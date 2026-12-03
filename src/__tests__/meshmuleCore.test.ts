import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import {
  MuleSensorDomain,
  encodeSensorHarvestFrame,
  decodeSensorHarvestFrame,
  encodeRidgeMuleEphemerisFrame,
  decodeRidgeMuleEphemerisFrame,
  hexToBytes,
  solveBarometricPhasedArray,
  solveGpsDeniedCanyonLocation,
  analyzeBasinRfTomography,
} from '../mesh-core';
import {
  clampToLoRaBudget,
  utf8ByteLength,
  encodeCompact16ByteBinary,
  decodeCompact16ByteBinary,
  decodeRadioPacket,
  MAX_LORA_FRAME_BYTES,
} from '../utils/radioEncoder';
import {
  decodeVarint,
  parseProtobufFields,
  tryExtractPositionFromProtobuf,
  buildMeshtasticToRadioTextPacket,
  buildMeshtasticToRadioBinaryPacket,
} from '../services/meshtasticRadioService';

describe('MeshMule-Core v1.1.0 End-to-End Regression Suite', () => {
  it('verifies SipHash-2-4 MACs across all seed ledger frames', () => {
    const ledgerPath = path.resolve(__dirname, '../../data/mule-collector-ledger.json');
    const ledger = JSON.parse(fs.readFileSync(ledgerPath, 'utf8'));
    const entries = Object.values(ledger) as Array<{
      rawHex: string;
      decoded: { harvestedAtUtc: number };
    }>;
    expect(entries.length).toBeGreaterThanOrEqual(4);
    for (const entry of entries) {
      const decoded = decodeSensorHarvestFrame(hexToBytes(entry.rawHex), entry.decoded.harvestedAtUtc);
      expect(decoded.macVerified).toBe(true);
    }
  });

  it('reconstructs the 5-point historical time-series (t-4..t0) without off-by-one drift', () => {
    const frame = encodeSensorHarvestFrame({
      stationCallsign: 'YOS-T1',
      sequenceNumber: 512,
      domain: MuleSensorDomain.USGS_HYDRO_GAUGE,
      batteryPercent: 93,
      solarCharging: true,
      tamperAlert: false,
      thresholdExceeded: false,
      relativeAgeSeconds: 30,
      lat: 37.7316,
      lon: -119.5582,
      elevationMeters: 1230,
      primaryValue: 12.5,
      secondaryValue: 645,
      tertiaryValue: 10.2,
      stepIntervalMinutes: 15,
      // 6 samples: [t-5, t-4, t-3, t-2, t-1, t0]
      historicalPrimarySeries: [11.9, 12.1, 12.2, 12.3, 12.4, 12.5],
    });
    expect(frame.byteLength).toBe(32);

    const decoded = decodeSensorHarvestFrame(frame, 1_700_000_030_000);
    expect(decoded.macVerified).toBe(true);
    expect(decoded.stationCallsign).toBe('YOS-T1');
    expect(decoded.reconstructedTimeSeries.map((p) => p.value)).toEqual([
      12.1, 12.2, 12.3, 12.4, 12.5,
    ]);

    // Flipping 1 bit invalidates SipHash-2-4 MAC
    const tampered = new Uint8Array(frame);
    tampered[20] ^= 0x01;
    const tamperedDecoded = decodeSensorHarvestFrame(tampered, 1_700_000_030_000);
    expect(tamperedDecoded.macVerified).toBe(false);
  });

  it('round-trips negative elevations (Death Valley -86m) and 0xB2 24h Ridge-Mule Ephemeris', () => {
    const dvFrame = encodeSensorHarvestFrame({
      stationCallsign: 'DV-B01',
      sequenceNumber: 7,
      domain: MuleSensorDomain.NPS_GEOTHERMAL_SEISMIC,
      batteryPercent: 88,
      solarCharging: true,
      tamperAlert: false,
      thresholdExceeded: false,
      relativeAgeSeconds: 15,
      lat: 36.2469,
      lon: -116.8169,
      elevationMeters: -86,
      primaryValue: 48.6,
      secondaryValue: 310,
      tertiaryValue: 14.2,
      stepIntervalMinutes: 15,
      historicalPrimarySeries: [48.2, 48.3, 48.4, 48.5, 48.6],
    });
    expect(decodeSensorHarvestFrame(dvFrame).elevationMeters).toBe(-86);

    const b2 = encodeRidgeMuleEphemerisFrame({
      gaugeId: '11264500',
      sequenceNumber: 109,
      waterTempC: 11.4,
      seaLevelPressureHpa: 1015.4,
      pressureDelta3hHpa: -2.1,
      biteWindowScore: 88,
      nwsAlertCode: 2,
      dischargeCfs24hSeries: [500, 510, 525, 550, 590, 630, 645, 640, 620, 600, 585, 575],
    });
    expect(b2.byteLength).toBe(32);
    const decB2 = decodeRidgeMuleEphemerisFrame(b2);
    expect(decB2.macVerified).toBe(true);
    expect(decB2.gaugeId).toBe('11264500');
    expect(decB2.reconstructed24hSeries).toHaveLength(12);
  });

  it('solves collinear river-canyon barometric pressure gradients without singular NaN/zero collapse', () => {
    const now = Date.now();
    // 3 nodes aligned strictly North-South in a steep river gorge
    const canyonNodes = [
      {
        nodeId: '!n1',
        callsign: 'S-END',
        lat: 37.70,
        lon: -119.55,
        elevationMetersAsl: 1200,
        stationPressureHpa: 879.8,
        ambientTempC: 15,
        timestampUtc: now,
      },
      {
        nodeId: '!n2',
        callsign: 'MID',
        lat: 37.75,
        lon: -119.55,
        elevationMetersAsl: 1200,
        stationPressureHpa: 879.3,
        ambientTempC: 15,
        timestampUtc: now,
      },
      {
        nodeId: '!n3',
        callsign: 'N-END',
        lat: 37.80,
        lon: -119.55,
        elevationMetersAsl: 1200,
        stationPressureHpa: 878.8,
        ambientTempC: 15,
        timestampUtc: now,
      },
    ];

    const sol = solveBarometricPhasedArray(canyonNodes);
    expect(sol.valid).toBe(true);
    expect(Number.isFinite(sol.meanSeaLevelPressureHpa)).toBe(true);
    expect(sol.gradientNorthHpaPer100Km).toBeLessThan(-5);
    expect(sol.gradientMagnitudeHpaPer100Km).toBeGreaterThan(5);
    expect(sol.approachingLowCardinal).toBe('N');
  });

  it('guards GPS-denied SAR and 915 MHz RF tomography against missing altitudes and camp co-location', () => {
    const sar = solveGpsDeniedCanyonLocation(876.4, 14.5, [
      {
        nodeId: '!a1',
        callsign: 'R1',
        lat: 37.75,
        lon: -119.55,
        elevationMetersAsl: Number.NaN,
        stationPressureHpa: 1013.2,
        isSeaLevelNormalized: true,
        ambientTempC: 12,
        rssiDbm: -88,
        snrDb: 6.5,
        timestampUtc: Date.now(),
      },
      {
        nodeId: '!a2',
        callsign: 'R2',
        lat: 37.73,
        lon: -119.52,
        elevationMetersAsl: 1650,
        stationPressureHpa: 830.1,
        ambientTempC: 11,
        rssiDbm: -94,
        snrDb: 3.0,
        timestampUtc: Date.now(),
      },
    ]);
    expect(sar.solved).toBe(true);
    expect(Number.isFinite(sar.estimatedElevationFeetAsl)).toBe(true);
    expect(sar.advisory.includes('NaN')).toBe(false);

    // Co-located camp peer at 0m should NOT trigger false basin thermal inversion
    const tomo = analyzeBasinRfTomography(37.74, -119.55, 1200, [
      {
        nodeId: '!camp',
        callsign: 'CAMP',
        lat: 37.74,
        lon: -119.55,
        elevationMetersAsl: 1200,
        rssiDbm: -42,
        snrDb: 12,
      },
    ]);
    expect(tomo.valid).toBe(true);
    expect(tomo.inversionDuctingDetected).toBe(false);
    expect(tomo.chords[0].linkRegime).toBe('NOMINAL_LINE_OF_SIGHT');
  });

  it('enforces strict 160-byte UTF-8 air budget and round-trips 16-byte CRC-8 binary frames', () => {
    const multiByte = 'TEMP:68°F | ΔP:-2.1hPa | 🌲'.repeat(8);
    const clamped = clampToLoRaBudget(multiByte, MAX_LORA_FRAME_BYTES);
    expect(utf8ByteLength(clamped)).toBeLessThanOrEqual(MAX_LORA_FRAME_BYTES);
    expect(decodeRadioPacket(clamped).isWithinBudget).toBe(true);

    const bin16 = encodeCompact16ByteBinary({
      nodeId: 0x49ca,
      latitude: 37.7316,
      longitude: -119.5582,
      biteScorePct: 88,
      waterTempF: 54,
      baroDeltaHundredths: -6,
      flags: 0b00001011,
      batteryPct: 96,
    });
    expect(bin16.byteLength).toBe(16);
    const dec16 = decodeCompact16ByteBinary(bin16);
    expect(dec16).not.toBeNull();
    expect(dec16?.crcValid).toBe(true);
    expect(dec16?.nodeId).toBe(0x49ca);
    expect(dec16?.latitude).toBeCloseTo(37.7316, 4);
    expect(dec16?.longitude).toBeCloseTo(-119.5582, 4);
    expect(dec16?.sosActive).toBe(true);

    // Corrupt 1 byte -> CRC-8 rejects
    const bad16 = new Uint8Array(bin16);
    bad16[4] ^= 0x80;
    expect(decodeCompact16ByteBinary(bad16)).toBeNull();
  });

  it('decodes 10-byte negative Protobuf varints (rx_rssi = -87 dBm) and structured POSITION_APP fixes', () => {
    // -87 in Protobuf int32 (10-byte sign-extended 64-bit varint): a9 ff ff ff ff ff ff ff ff 01
    // Followed by field 12 hop_limit = 3 (tag 0x60, val 0x03)
    const packetBytes = new Uint8Array([
      0x58, // field 11, wireType 0 (rx_rssi)
      0xa9, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0x01,
      0x60, 0x03, // field 12, wireType 0 (hop_limit = 3)
    ]);

    const varRes = decodeVarint(packetBytes, 1);
    expect(varRes).not.toBeNull();
    expect((varRes!.value | 0)).toBe(-87);
    expect(varRes!.nextOffset).toBe(11);

    const fields = parseProtobufFields(packetBytes);
    expect(fields).toHaveLength(2);
    expect((fields[0].varint! | 0)).toBe(-87);
    expect(fields[1].fieldNumber).toBe(12);
    expect(fields[1].varint).toBe(3);

    // Structured POSITION_APP with non-adjacent fields: field 1 lat_i, field 3 altitude=1230m, field 2 lon_i, field 19 sats=9
    const posBuf = new ArrayBuffer(20);
    const dv = new DataView(posBuf);
    dv.setInt32(0, Math.round(37.7316 * 1e7), true);
    dv.setInt32(4, Math.round(-119.5582 * 1e7), true);
    const latBytes = new Uint8Array(posBuf, 0, 4);
    const lonBytes = new Uint8Array(posBuf, 4, 4);
    const posProto = new Uint8Array([
      0x0d, ...latBytes,          // field 1 sfixed32
      0x18, 0xce, 0x09,           // field 3 altitude = 1230m
      0x15, ...lonBytes,          // field 2 sfixed32 (after field 3 — broke old raw byte scanner!)
      0x98, 0x01, 0x09,           // field 19 sats_in_view = 9
    ]);
    const fix = tryExtractPositionFromProtobuf(posProto);
    expect(fix).not.toBeNull();
    expect(fix?.latitude).toBeCloseTo(37.7316, 4);
    expect(fix?.longitude).toBeCloseTo(-119.5582, 4);
    expect(fix?.altitudeMeters).toBe(1230);
    expect(fix?.satsInView).toBe(9);

    // Verify ToRadio packet builders
    const txt = buildMeshtasticToRadioTextPacket('PING #1', 0, false);
    expect(txt.protoBytes[0]).toBe(0x0a);
    expect(txt.packetId).toBeGreaterThan(0);

    const bin = buildMeshtasticToRadioBinaryPacket(new Uint8Array(16), 256, 0);
    expect(bin.protoBytes[0]).toBe(0x0a);
    expect(bin.packetId).toBeGreaterThan(0);
  });
});
