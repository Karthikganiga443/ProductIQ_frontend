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
            // Call Backend to Verify OTP & Login
            const apiUrl = getApiBaseUrl();
            const response = await axios.post(
                `${apiUrl}/api/verify-otp`,
                { name, phone, otp: enteredOtp },
                { timeout: 5000 }
            );

            console.log('Login Result:', response.data);

            // Save session to AsyncStorage
            const userData = {
                name: response.data.user.name,
                userId: response.data.user.id,
                phone: response.data.user.phone
            };
            await saveSession(userData);

            // Request Location Permission
            const { status } = await Location.requestForegroundPermissionsAsync();
            if (status !== 'granted') {
                Alert.alert('Permission Required', 'Location access is needed for product verification.');
            }

            router.replace({
                pathname: '/dashboard',
                params: userData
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
        <SafeAreaView style={{ flex: 1, backgroundColor: '#0f172a' }}>
            <KeyboardAvoidingView
                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                style={styles.container}
            >
                <LinearGradient
                    colors={['#0f172a', '#1e293b', '#0f172a']}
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
                            colors={['#38bdf8', '#0284c7']}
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
