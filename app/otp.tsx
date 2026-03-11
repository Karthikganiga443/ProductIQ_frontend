import axios from 'axios';
import { LinearGradient } from 'expo-linear-gradient';
import * as Location from 'expo-location';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { styles } from '../src/styles/otp.styles';
import { getApiBaseUrl } from '../src/utils/api';
import { saveSession } from '../src/utils/session';

export default function OtpScreen() {
    const [otp, setOtp] = useState(['', '', '', '', '', '']);
    const [loading, setLoading] = useState(false);
    const router = useRouter();
    const { name, phone } = useLocalSearchParams();
    const inputRefs = useRef<Array<TextInput | null>>([]);

    const handleOtpChange = (value: string, index: number) => {
        const newOtp = [...otp];
        newOtp[index] = value;
        setOtp(newOtp);

        // Move forward if a value is entered
        if (value.length > 0 && index < 5) {
            inputRefs.current[index + 1]?.focus();
        }
    };

    const handleKeyPress = (e: any, index: number) => {
        // Handle backspace to move backward
        if (e.nativeEvent.key === 'Backspace' && otp[index] === '' && index > 0) {
            inputRefs.current[index - 1]?.focus();
        }
    };

    const handleResend = async () => {
        setLoading(true);
        try {
            const apiUrl = getApiBaseUrl();
            const response = await axios.post(`${apiUrl}/api/send-otp`, { phone });

            if (response.data.dev_debug_otp) {
                Alert.alert("Dev Mode", `SMS Failed. OTP is: ${response.data.dev_debug_otp}`);
            } else {
                Alert.alert('Success', 'code sent successfully');
            }
        } catch (error) {
            console.error('Resend Failed:', error);
            Alert.alert('Error', 'Failed to resend code');
        } finally {
            setLoading(false);
        }
    };

    const handleVerify = async () => {
        const enteredOtp = otp.join('');
        if (enteredOtp.length < 6) {
            Alert.alert('Error', 'Please enter a 6-digit code');
            return;
        }

        setLoading(true);

        try {
            // 1. Get Location (Optional but recommended)
            let locationData = null;
            let addressData = null;

            try {
                const { status } = await Location.requestForegroundPermissionsAsync();
                if (status === 'granted') {
                    const location = await Location.getCurrentPositionAsync({
                        accuracy: Location.Accuracy.Balanced,
                    });

                    locationData = {
                        latitude: location.coords.latitude,
                        longitude: location.coords.longitude,
                    };

                    // Reverse Geocode to get City, State, Country
                    const addresses = await Location.reverseGeocodeAsync({
                        latitude: location.coords.latitude,
                        longitude: location.coords.longitude,
                    });

                    if (addresses.length > 0) {
                        const addr = addresses[0];
                        addressData = {
                            city: addr.city || addr.subregion,
                            state: addr.region,
                            country: addr.country,
                        };
                    }
                }
            } catch (locError) {
                console.warn('Location fetch failed:', locError);
                // Continue without location
            }

            // 2. Call Backend to Verify OTP & Login with Location Data
            const apiUrl = getApiBaseUrl();
            const response = await axios.post(
                `${apiUrl}/api/verify-otp`,
                {
                    name,
                    phone,
                    otp: enteredOtp,
                    location: locationData,
                    address: addressData
                },
                { timeout: 10000 } // Increased timeout for location processing if needed
            );

            console.log('Login Result:', response.data);

            // 3. Save session to AsyncStorage including location
            // The backend returns the full user object with location fields
            const userData = {
                name: response.data.user.name,
                userId: response.data.user.id,
                phone: response.data.user.phone,
                // Add location fields if they exist in the response or fallback to what we just fetched
                latitude: response.data.user.latitude || locationData?.latitude?.toString(),
                longitude: response.data.user.longitude || locationData?.longitude?.toString(),
                city: response.data.user.city || addressData?.city,
                state: response.data.user.state || addressData?.state,
                country: response.data.user.country || addressData?.country
            };

            await saveSession(userData);

            router.replace({
                pathname: '/dashboard',
                params: userData as any
            });

        } catch (error: any) {
            console.error('Login Failed:', error);
            const msg = error.response?.data?.error || 'Invalid verification code or server error';
            Alert.alert('Error', msg);
        } finally {
            setLoading(false);
        }
    };

    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: '#f0f4f8' }}>
            <KeyboardAvoidingView
                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                style={styles.container}
            >
                <LinearGradient
                    colors={['#f0f4f8', '#e2e8f0', '#f0f4f8']}
                    style={styles.gradient}
                >
                    <View style={styles.headerContainer}>
                        <Text style={styles.title}>Verify Code</Text>
                        <Text style={styles.subtitle}>
                            Code sent to {phone}{'\n'}
                        </Text>
                    </View>

                    <View style={styles.otpContainer}>
                        {[0, 1, 2, 3, 4, 5].map((index) => (
                            <TextInput
                                key={index}
                                ref={(ref) => { inputRefs.current[index] = ref; }}
                                style={styles.otpInput}
                                maxLength={1}
                                keyboardType="number-pad"
                                value={otp[index]}
                                onChangeText={(val) => handleOtpChange(val, index)}
                                onKeyPress={(e) => handleKeyPress(e, index)}
                                placeholder="-"
                                placeholderTextColor="rgba(255, 255, 255, 0.2)"
                            />
                        ))}
                    </View>

                    <TouchableOpacity
                        style={[styles.button, loading && { opacity: 0.7 }]}
                        onPress={handleVerify}
                        disabled={loading}
                    >
                        <LinearGradient
                            colors={['#2563eb', '#1d4ed8']} // Royal blue from logo
                            style={styles.buttonGradient}
                            start={{ x: 0, y: 0 }}
                            end={{ x: 1, y: 0 }}
                        >
                            {loading ? (
                                <ActivityIndicator color="#ffffff" />
                            ) : (
                                <Text style={styles.buttonText}>Verify & Login</Text>
                            )}
                        </LinearGradient>
                    </TouchableOpacity>

                    <View style={styles.resendContainer}>
                        <Text style={styles.resendText}>Didn't receive the code?</Text>
                        <TouchableOpacity onPress={handleResend} disabled={loading}>
                            <Text style={styles.resendLink}>Resend Code</Text>
                        </TouchableOpacity>
                    </View>
                </LinearGradient>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
}
