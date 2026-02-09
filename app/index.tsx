import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Animated, Image, KeyboardAvoidingView, Platform, ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { styles } from '../src/styles/login.styles';

export default function EntryPoint() {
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

        const timer = setTimeout(() => {
            setShowSplash(false);
        }, 3000);

        return () => clearTimeout(timer);
    }, []);

    if (showSplash) {
        return (
            <SafeAreaView style={{ flex: 1, backgroundColor: '#0f172a' }}>
                <LinearGradient
                    colors={['#0f172a', '#1e293b', '#0f172a']}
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
                            backgroundColor: 'rgba(255, 255, 255, 0.05)',
                            justifyContent: 'center',
                            alignItems: 'center',
                            marginBottom: 40,
                            borderWidth: 2,
                            borderColor: 'rgba(56, 189, 248, 0.5)',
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

function LoginScreen() {
    const [name, setName] = useState('');
    const [phone, setPhone] = useState('');
    const [loading, setLoading] = useState(false);
    const router = useRouter();

    const handleGetOtp = async () => {
        if (!name.trim() || !phone.trim()) {
            Alert.alert('Error', 'Please enter both name and phone number');
            return;
        }

        setLoading(true);
        // Simulate API call delay
        setTimeout(() => {
            setLoading(false);
            // Navigate to OTP screen
            router.push({
                pathname: '/otp',
                params: {
                    name,
                    phone
                }
            });
        }, 1000); // 1 second delay to simulate network
    };

    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: '#0f172a' }}>
            <KeyboardAvoidingView
                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                style={styles.container}
            >
                <ScrollView contentContainerStyle={{ flexGrow: 1 }}>
                    <LinearGradient
                        colors={['#0f172a', '#1e293b', '#0f172a']}
                        style={styles.gradient}
                    >
                        <View style={styles.headerContainer}>
                            <View style={{
                                width: 60,
                                height: 60,
                                borderRadius: 30,
                                backgroundColor: 'rgba(255, 255, 255, 0.05)',
                                justifyContent: 'center',
                                alignItems: 'center',
                                marginBottom: 20,
                                borderWidth: 1,
                                borderColor: 'rgba(56, 189, 248, 0.3)',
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
                                <TextInput
                                    style={styles.input}
                                    placeholder="+91 00000 00000"
                                    placeholderTextColor="#64748b"
                                    keyboardType="phone-pad"
                                    value={phone}
                                    onChangeText={setPhone}
                                />
                            </View>

                            <TouchableOpacity
                                style={[styles.button, loading && { opacity: 0.7 }]}
                                onPress={handleGetOtp}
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
                                        <Text style={styles.buttonText}>Get OTP</Text>
                                    )}
                                </LinearGradient>
                            </TouchableOpacity>
                        </View>
                    </LinearGradient>
                </ScrollView>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
}
