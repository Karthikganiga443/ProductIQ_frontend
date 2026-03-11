import axios from 'axios';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Animated, FlatList, Image, KeyboardAvoidingView, Modal, Platform, ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { styles } from '../src/styles/login.styles';
import { getApiBaseUrl } from '../src/utils/api';
import { getSession } from '../src/utils/session';

export default function EntryPoint() {
    const router = useRouter();
    const [showSplash, setShowSplash] = useState(true);
    const fadeAnim = useRef(new Animated.Value(0)).current;
    const scaleAnim = useRef(new Animated.Value(0.8)).current;

    // Dot animations
    const dot1 = useRef(new Animated.Value(0)).current;
    const dot2 = useRef(new Animated.Value(0)).current;
    const dot3 = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        // Entrance animation
        Animated.parallel([
            Animated.timing(fadeAnim, {
                toValue: 1,
                duration: 800,
                useNativeDriver: true,
            }),
            Animated.spring(scaleAnim, {
                toValue: 1,
                friction: 4,
                useNativeDriver: true,
            })
        ]).start();

        // Dots loading animation
        const animateDots = (anim: Animated.Value, delay: number) => {
            Animated.loop(
                Animated.sequence([
                    Animated.delay(delay),
                    Animated.timing(anim, {
                        toValue: -10,
                        duration: 400,
                        useNativeDriver: true,
                    }),
                    Animated.timing(anim, {
                        toValue: 0,
                        duration: 400,
                        useNativeDriver: true,
                    }),
                ])
            ).start();
        };

        animateDots(dot1, 0);
        animateDots(dot2, 200);
        animateDots(dot3, 400);

        const checkSession = async () => {
            try {
                const session = await getSession();
                if (session) {
                    // Give splash screen some time to show
                    setTimeout(() => {
                        router.replace({
                            pathname: '/dashboard',
                            params: session as any
                        });
                    }, 2000);
                    return true;
                }
            } catch (e) {
                console.error('Failed to check session:', e);
            }
            return false;
        };

        const timer = setTimeout(async () => {
            const hasSession = await checkSession();
            if (!hasSession) {
                setShowSplash(false);
            }
        }, 3000);

        return () => clearTimeout(timer);
    }, []);

    if (showSplash) {
        return (
            <SafeAreaView style={{ flex: 1, backgroundColor: '#f0f4f8' }}>
                <LinearGradient
                    colors={['#f0f4f8', '#e2e8f0', '#f0f4f8']}
                    style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}
                >
                    <Animated.View style={{
                        opacity: fadeAnim,
                        transform: [{ scale: scaleAnim }],
                        alignItems: 'center'
                    }}>
                        <View style={{
                            width: 100,
                            height: 100,
                            borderRadius: 50,
                            backgroundColor: '#ffffff',
                            justifyContent: 'center',
                            alignItems: 'center',
                            marginBottom: 40,
                            borderWidth: 3,
                            borderColor: '#2563eb', // Royal blue from logo
                            shadowColor: '#000',
                            shadowOffset: { width: 0, height: 4 },
                            shadowOpacity: 0.15,
                            elevation: 5,
                            overflow: 'hidden'
                        }}>
                            <Image
                                source={require('../assets/images/logo.png')}
                                style={{ width: '100%', height: '100%' }}
                                resizeMode="cover"
                            />
                        </View>

                        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                            {[dot1, dot2, dot3].map((anim, i) => (
                                <Animated.View
                                    key={i}
                                    style={{
                                        width: 10,
                                        height: 10,
                                        borderRadius: 5,
                                        backgroundColor: '#38bdf8',
                                        marginHorizontal: 4,
                                        transform: [{ translateY: anim }]
                                    }}
                                />
                            ))}
                        </View>
                    </Animated.View>
                </LinearGradient>
            </SafeAreaView>
        );
    }

    return <LoginScreen />;
}

const COUNTRIES = [
    { name: 'India', code: '+91', flag: '🇮🇳' },
    { name: 'USA', code: '+1', flag: '🇺🇸' },
    { name: 'UK', code: '+44', flag: '🇬🇧' },
    { name: 'Canada', code: '+1', flag: '🇨🇦' },
    { name: 'Australia', code: '+61', flag: '🇦🇺' },
    { name: 'Germany', code: '+49', flag: '🇩🇪' },
    { name: 'France', code: '+33', flag: '🇫🇷' },
    { name: 'Japan', code: '+81', flag: '🇯🇵' },
    { name: 'China', code: '+86', flag: '🇨🇳' },
    { name: 'Brazil', code: '+55', flag: '🇧🇷' },
    { name: 'Russia', code: '+7', flag: '🇷🇺' },
    { name: 'South Korea', code: '+82', flag: '🇰🇷' },
];

function LoginScreen() {
    const [name, setName] = useState('');
    const [phone, setPhone] = useState('');
    const [countryCode, setCountryCode] = useState('+91');
    const [showCountryPicker, setShowCountryPicker] = useState(false);
    const [loading, setLoading] = useState(false);
    const router = useRouter();

    const handleGetOtp = async () => {
        if (!name.trim() || !phone.trim()) {
            Alert.alert('Error', 'Please enter both name and phone number');
            return;
        }

        const fullPhone = `${countryCode} ${phone}`;

        setLoading(true);
        try {
            const apiUrl = getApiBaseUrl();
            const response = await axios.post(`${apiUrl}/api/send-otp`, { phone: fullPhone });

            if (response.data.dev_debug_otp) {
                Alert.alert("Dev Mode", `SMS Failed (Account Limit). OTP is: ${response.data.dev_debug_otp}`);
            }

            router.push({
                pathname: '/otp',
                params: {
                    name,
                    phone: fullPhone
                }
            });
        } catch (error) {
            console.error('Failed to send OTP:', error);
            Alert.alert('Error', 'Failed to send OTP. Please check your connection or try again.');
        } finally {
            setLoading(false);
        }
    };

    const renderCountryItem = ({ item }: { item: typeof COUNTRIES[0] }) => (
        <TouchableOpacity
            style={styles.modalItem}
            onPress={() => {
                setCountryCode(item.code);
                setShowCountryPicker(false);
            }}
        >
            <Text style={{ fontSize: 24 }}>{item.flag}</Text>
            <Text style={styles.modalItemText}>{item.name} ({item.code})</Text>
        </TouchableOpacity>
    );

    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: '#f0f4f8' }}>
            <KeyboardAvoidingView
                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                style={styles.container}
            >
                <ScrollView contentContainerStyle={{ flexGrow: 1 }}>
                    <LinearGradient
                        colors={['#f0f4f8', '#e2e8f0', '#f0f4f8']}
                        style={styles.gradient}
                    >
                        <View style={styles.headerContainer}>
                            <View style={{
                                width: 60,
                                height: 60,
                                borderRadius: 30,
                                backgroundColor: '#ffffff',
                                justifyContent: 'center',
                                alignItems: 'center',
                                marginBottom: 20,
                                borderWidth: 2,
                                borderColor: '#2563eb', // Royal blue from logo
                                shadowColor: '#000',
                                shadowOffset: { width: 0, height: 2 },
                                shadowOpacity: 0.1,
                                elevation: 3,
                                overflow: 'hidden'
                            }}>
                                <Image
                                    source={require('../assets/images/logo.png')}
                                    style={{ width: '100%', height: '100%' }}
                                    resizeMode="cover"
                                />
                            </View>
                            <Text style={styles.title}>Welcome</Text>
                            <Text style={styles.subtitle}>Enter your phone number to login</Text>
                        </View>

                        <View style={styles.formContainer}>
                            <View style={styles.inputWrapper}>
                                <Text style={styles.label}>Full Name</Text>
                                <TextInput
                                    style={styles.input}
                                    placeholder="Enter your name"
                                    placeholderTextColor="#64748b"
                                    value={name}
                                    onChangeText={setName}
                                />
                            </View>

                            <View style={styles.inputWrapper}>
                                <Text style={styles.label}>Phone Number</Text>
                                <View style={styles.phoneInputContainer}>
                                    <TouchableOpacity
                                        style={styles.countryButton}
                                        onPress={() => setShowCountryPicker(true)}
                                    >
                                        <Text style={styles.countryButtonText}>{countryCode}</Text>
                                    </TouchableOpacity>
                                    <TextInput
                                        style={styles.phoneInput}
                                        placeholder="00000 00000"
                                        placeholderTextColor="#64748b"
                                        keyboardType="phone-pad"
                                        value={phone}
                                        onChangeText={setPhone}
                                    />
                                </View>
                            </View>

                            <TouchableOpacity
                                style={[styles.button, loading && { opacity: 0.7 }]}
                                onPress={handleGetOtp}
                                disabled={loading}
                            >
                                <LinearGradient
                                    colors={['#2563eb', '#1d4ed8']} // Royal blue from logo - matching brand
                                    style={styles.buttonGradient}
                                    start={{ x: 0, y: 0 }}
                                    end={{ x: 1, y: 0 }}
                                >
                                    {loading ? (
                                        <ActivityIndicator color="#ffffff" />
                                    ) : (
                                        <Text style={styles.buttonText}>Get OTP</Text>
                                    )}
                                </LinearGradient>
                            </TouchableOpacity>
                        </View>
                    </LinearGradient>
                </ScrollView>
            </KeyboardAvoidingView>

            <Modal
                visible={showCountryPicker}
                animationType="slide"
                transparent={true}
                onRequestClose={() => setShowCountryPicker(false)}
            >
                <View style={styles.modalOverlay}>
                    <View style={styles.modalContent}>
                        <Text style={styles.modalTitle}>Select Country Code</Text>
                        <FlatList
                            data={COUNTRIES}
                            keyExtractor={(item) => item.code + item.name}
                            renderItem={renderCountryItem}
                            showsVerticalScrollIndicator={false}
                        />
                        <TouchableOpacity
                            style={styles.closeButton}
                            onPress={() => setShowCountryPicker(false)}
                        >
                            <Text style={styles.closeButtonText}>Close</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>
        </SafeAreaView>
    );
}
