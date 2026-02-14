import Constants from 'expo-constants';
import { Platform } from 'react-native';

const API_PORT = 3000;

/** Get the dev machine's host (same one Expo uses) so the device can reach the backend. */
function getDevHost(): string | null {
    const takeHost = (s: string): string | null => {
        const clean = s.replace(/^exp:\/\//, '').replace(/^https?:\/\//, '');
        const host = clean.split(':')[0];
        return host || null;
    };

    // 1) debuggerHost is set by Metro when running in Expo Go (e.g. "192.168.29.12:8081")
    const debuggerHost = (Constants as any).manifest?.debuggerHost;
    if (typeof debuggerHost === 'string') {
        const host = takeHost(debuggerHost);
        if (host) return host;
    }

    // 2) hostUri from expoConfig or platform (set by @expo/cli in dev)
    const hostUri =
        Constants.expoConfig?.hostUri ??
        (Constants as any).platform?.hostUri ??
        (Constants as any).manifest?.hostUri;
    if (typeof hostUri === 'string') {
        const host = takeHost(hostUri);
        if (host) return host;
    }

    return null;
}

export function getApiBaseUrl(): string {
    // 1) First priority: Use the environment variable if manually set
    if (process.env.EXPO_PUBLIC_API_URL) {
        const url = process.env.EXPO_PUBLIC_API_URL.replace(/\/$/, '');
        if (__DEV__) console.log('[API] Using backend URL (.env):', url);
        return url;
    }

    // 2) Second priority: Auto-detect host from Metro (handy for local Wi-Fi development)
    const host = getDevHost();
    if (host) {
        const url = `http://${host}:${API_PORT}`;
        if (__DEV__) console.log('[API] Using backend URL (Metro host detection):', url);
        return url;
    }

    // 3) Fallbacks for emulators
    if (Platform.OS === 'android') {
        return `http://10.0.2.2:${API_PORT}`;
    }
    return `http://localhost:${API_PORT}`;
}
