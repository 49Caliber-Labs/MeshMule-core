/**
 * @49caliber-labs/meshmule-core — Canonical Single-Source-of-Truth Barrel Export
 *
 * Exports:
 *  1. 32-Byte SipHash-2-4 Codec (`0xA1` Sensor Harvest + `0xB2` Ridge-Mule Ephemeris)
 *  2. Store-and-Forward Citizen-Science IndexedDB Outbox & GeoJSON/CSV Exporter
 *  3. 2D Distributed Barometric Phased-Array (\nabla P) & GPS-Denied Canyon SAR Solver
 *  4. Passive 915 MHz RF Atmospheric Tomography Engine
 *  5. Off-Grid LoRa Pipe & 16-Byte CRC-8 Binary Encoder/Decoder
 *  6. Universal Meshtastic Hardware Transport (Native Capacitor BLE, Web BLE, Web Serial, Wi-Fi HTTP)
 *  7. Unified TacticalRadioModal (`hostMode: 'standalone' | 'bitewindow'`)
 */

export * from './types';
export * from './mesh-core';
export * from './utils/radioEncoder';
export * from './services/meshtasticRadioService';
export * from './components/TacticalRadioModal';
