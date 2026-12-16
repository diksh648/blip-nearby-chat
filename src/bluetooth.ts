import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import type { MessageKind } from './types';

export interface RadarProfile {
  name: string;
  handle: string;
  bio: string;
  interests: string[];
  color: string;
}

export interface DiscoveredPhone {
  mac: string;
  name: string;
  rssi: number;
  distance: number;
}

export interface BluetoothFrame {
  type: 'request' | 'accept' | 'decline' | 'message';
  fromMac: string;
  name?: string;
  handle?: string;
  bio?: string;
  color?: string;
  interests?: string[];
  id?: string;
  kind?: MessageKind;
  text?: string;
  media?: string;
  duration?: number;
  createdAt?: number;
}

export interface BluetoothStateEvent {
  on: boolean;
}

interface BluetoothChatPlugin {
  startRadar(options: RadarProfile): Promise<void>;
  stopRadar(): Promise<void>;
  sendRequest(options: { mac: string }): Promise<void>;
  acceptRequest(options: { mac: string }): Promise<void>;
  declineRequest(options: { mac: string }): Promise<void>;
  sendMessage(options: {
    mac: string;
    id: string;
    kind: MessageKind;
    text?: string;
    media?: string;
    duration?: number;
    createdAt: number;
  }): Promise<void>;
  addListener(eventName: 'frame', listener: (event: BluetoothFrame) => void): Promise<PluginListenerHandle>;
  addListener(eventName: 'device', listener: (event: DiscoveredPhone) => void): Promise<PluginListenerHandle>;
  addListener(eventName: 'bluetoothState', listener: (event: BluetoothStateEvent) => void): Promise<PluginListenerHandle>;
}

export const BluetoothChat = registerPlugin<BluetoothChatPlugin>('BluetoothChat');

// Real Bluetooth discovery and chat exist only in the Android app. A normal browser cannot use it.
export const isRealBluetoothAvailable = Capacitor.getPlatform() === 'android';
