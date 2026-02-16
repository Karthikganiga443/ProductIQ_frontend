import AsyncStorage from '@react-native-async-storage/async-storage';

const SESSION_KEY = 'userSession';

export interface UserSession {
    userId: string;
    name: string;
    phone: string;
    latitude?: string;
    longitude?: string;
    city?: string;
    state?: string;
    country?: string;
}

export const saveSession = async (user: UserSession) => {
    try {
        await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(user));
    } catch (error) {
        console.error('Error saving session:', error);
    }
};

export const getSession = async (): Promise<UserSession | null> => {
    try {
        const session = await AsyncStorage.getItem(SESSION_KEY);
        return session ? (JSON.parse(session) as UserSession) : null;
    } catch (error) {
        console.error('Error getting session:', error);
        return null;
    }
};

export const clearSession = async () => {
    try {
        await AsyncStorage.removeItem(SESSION_KEY);
    } catch (error) {
        console.error('Error clearing session:', error);
    }
};

