import { Ionicons } from '@expo/vector-icons';
import axios from 'axios';
import * as FileSystem from 'expo-file-system/legacy';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { styles } from '../src/styles/dashboard.styles';
import { getApiBaseUrl } from '../src/utils/api';
import { clearSession, getSession, saveSession } from '../src/utils/session';

export default function DashboardScreen() {
    const router = useRouter();
    const { name: paramName, phone: paramPhone, latitude, longitude, city, state, country } = useLocalSearchParams();
    const [name, setName] = useState<string>((paramName as string) || '');
    const [phone, setPhone] = useState<string>((paramPhone as string) || '');
    const [images, setImages] = useState<string[]>([]);
    const [asking, setAsking] = useState(false);
    const [answer, setAnswer] = useState<any | null>(null);
    const [extraInfo, setExtraInfo] = useState('');

    // Initialize location/address from params if available
    const [location, setLocation] = useState<Location.LocationObject | null>(
        latitude && longitude ? {
            coords: {
                latitude: parseFloat(latitude as string),
                longitude: parseFloat(longitude as string),
                altitude: null,
                accuracy: null,
                altitudeAccuracy: null,
                heading: null,
                speed: null
            },
            timestamp: Date.now()
        } : null
    );
    const [address, setAddress] = useState<{ city: string; state: string; country: string } | null>(
        city || country ? {
            city: (city as string) || '',
            state: (state as string) || '',
            country: (country as string) || ''
        } : null
    );

    useEffect(() => {
        const loadSessionAndLocation = async () => {
            let sessionLocationFound = false;

            // If we don't have name/phone, we likely need to load session
            // Or if we have name/phone but NO location, let's check session just in case it has location
            if (!name || !phone || !location) {
                try {
                    const session = await getSession();
                    if (session) {
                        if (!name) setName(session.name);
                        if (!phone) setPhone(session.phone);

                        // If we didn't get location from params, try session
                        if (!location && session.latitude && session.longitude) {
                            setLocation({
                                coords: {
                                    latitude: parseFloat(session.latitude),
                                    longitude: parseFloat(session.longitude),
                                    altitude: null,
                                    accuracy: null,
                                    altitudeAccuracy: null,
                                    heading: null,
                                    speed: null
                                },
                                timestamp: Date.now()
                            });
                            sessionLocationFound = true;
                        }

                        if (!address && (session.city || session.country)) {
                            setAddress({
                                city: session.city || '',
                                state: session.state || '',
                                country: session.country || ''
                            });
                        }
                    }
                } catch (e) {
                    console.error('Failed to load session in dashboard:', e);
                }
            }

            // Only fetch if we still don't have location
            if (!location && !latitude && !sessionLocationFound) {
                await fetchCurrentLocation();
            }
        };

        loadSessionAndLocation();
    }, []);

    const fetchCurrentLocation = async () => {
        try {
            console.log('Fetching new location...');
            const { status } = await Location.getForegroundPermissionsAsync();
            // If not granted, try requesting
            if (status !== 'granted') {
                const req = await Location.requestForegroundPermissionsAsync();
                if (req.status !== 'granted') return;
            }

            const loc = await Location.getCurrentPositionAsync({});
            setLocation(loc);

            const geo = await Location.reverseGeocodeAsync({
                latitude: loc.coords.latitude,
                longitude: loc.coords.longitude
            });

            if (geo.length > 0) {
                const newAddress = {
                    city: geo[0].city || geo[0].name || 'Unknown City',
                    state: geo[0].region || 'Unknown State',
                    country: geo[0].country || 'Unknown Country'
                };
                setAddress(newAddress);

                // Need to update session with this new location so we don't fetch again
                try {
                    const session = await getSession();
                    if (session) {
                        const updatedSession = {
                            ...session,
                            latitude: loc.coords.latitude.toString(),
                            longitude: loc.coords.longitude.toString(),
                            city: newAddress.city,
                            state: newAddress.state,
                            country: newAddress.country
                        };
                        await saveSession(updatedSession);
                        console.log('Session updated with new location');
                    }
                } catch (err) {
                    console.warn('Failed to update session with location', err);
                }
            }
        } catch (e) {
            console.warn('Location fetch failed:', e);
        }
    };

    const handleLogout = () => {
        Alert.alert(
            'Logout',
            'Are you sure you want to logout?',
            [
                { text: 'Cancel', style: 'cancel' },
                {
                    text: 'Logout',
                    style: 'destructive',
                    onPress: async () => {
                        await clearSession();
                        router.replace('/');
                    }
                }
            ]
        );
    };

    const takePhoto = async () => {
        try {
            // Already should have permission from OTP or mount
            if (!location) {
                await fetchCurrentLocation();
            }

            const result = await ImagePicker.launchCameraAsync({
                mediaTypes: ImagePicker.MediaTypeOptions.Images,
                allowsEditing: true,
                aspect: [2, 3],
                quality: 0.6,
            });

            if (!result.canceled && result.assets && result.assets.length > 0) {
                setImages((prev) => [result.assets[0].uri, ...prev]);
            }
        } catch (error) {
            console.error('Error:', error);
            Alert.alert('Error', 'Failed to capture photo');
        }
    };

    const deleteImage = (uri: string) => {
        setImages((prev) => prev.filter((u) => u !== uri));
    };

    const askAboutAll = async () => {
        if (images.length === 0) {
            Alert.alert('No photos', 'Please capture at least one product photo first.');
            return;
        }

        try {
            setAsking(true);
            setAnswer(null);

            const imageDataUrls = await Promise.all(
                images.map(async (uri) => {
                    const base64 = await FileSystem.readAsStringAsync(uri, {
                        encoding: 'base64' as any,
                    });
                    return `data:image/jpeg;base64,${base64}`;
                })
            );

            console.log(`[Dashboard] Sending ${images.length} images for analysis...`);
            const apiUrl = getApiBaseUrl();
            const resp = await axios.post(
                `${apiUrl}/api/analyze-product`,
                {
                    imageDataUrls,
                    extraInfo,
                    location: location ? { latitude: location.coords.latitude, longitude: location.coords.longitude } : null,
                    address
                },
                { timeout: 60000 } // Increased to 60s
            );

            let resultText = resp.data?.result || '';

            // Robust JSON extraction: Find first '{' and last '}'
            const jsonMatch = resultText.match(/\{[\s\S]*\}/);
            if (jsonMatch) {
                resultText = jsonMatch[0];
            }

            try {
                const parsed = JSON.parse(resultText);
                setAnswer(parsed);

                // Save to DB with location and address
                const apiUrl = getApiBaseUrl();
                await axios.post(`${apiUrl}/api/save-scan`, {
                    name,
                    phone,
                    productName: parsed.product_description?.name,
                    query: extraInfo,
                    category: parsed.product_description?.category,
                    latitude: location?.coords.latitude,
                    longitude: location?.coords.longitude,
                    city: address?.city,
                    state: address?.state,
                    country: address?.country,
                    analysisResult: parsed
                });

            } catch (parseError) {
                console.error('JSON Parse Error/Save Error:', parseError);
                setAnswer({ raw: resultText });
            }
        } catch (e: any) {
            console.error('Analyze/Save failed:', e);
            Alert.alert('Error', 'Something went wrong, please try again');
        } finally {
            setAsking(false);
        }
    };

    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: '#0f172a' }}>
            <KeyboardAvoidingView
                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                style={{ flex: 1 }}
            >
                <View style={styles.container}>
                    <View style={styles.header}>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                            <Text style={styles.welcomeText}>
                                Hello, <Text style={styles.userName}>{name || 'User'}</Text> 👋
                            </Text>
                            <TouchableOpacity
                                style={styles.logoutButtonSmall}
                                onPress={handleLogout}
                            >
                                <Ionicons name="log-out-outline" size={20} color="#ef4444" />
                            </TouchableOpacity>
                        </View>
                        <View style={styles.locationTag}>
                            <Ionicons name="location" size={12} color="#38bdf8" />
                            <Text style={styles.locationText}>
                                {address ? `${address.city}, ${address.country}` : 'Fetching address...'}
                            </Text>
                        </View>
                    </View>

                    <ScrollView
                        style={styles.content}
                        contentContainerStyle={{ paddingBottom: 60 }}
                        keyboardShouldPersistTaps="handled"
                    >
                        <TouchableOpacity style={styles.cameraButton} onPress={takePhoto}>
                            <Ionicons name="camera" size={24} color="#0f172a" />
                            <Text style={styles.cameraButtonText}>Take New Photo</Text>
                        </TouchableOpacity>

                        <Text style={styles.sectionTitle}>Your Gallery ({images.length})</Text>

                        {images.length === 0 ? (
                            <View style={styles.emptyState}>
                                <Ionicons name="images-outline" size={48} color="#334155" />
                                <Text style={styles.emptyStateText}>
                                    No photos yet.{'\n'}Tap the button above to capture one!
                                </Text>
                            </View>
                        ) : (
                            <View style={styles.imageGrid}>
                                {images.map((uri, index) => (
                                    <View key={index} style={styles.imageWrapper}>
                                        <Image
                                            source={{ uri }}
                                            style={styles.capturedImage}
                                            contentFit="contain"
                                            transition={1000}
                                        />

                                        <TouchableOpacity
                                            style={{
                                                position: 'absolute',
                                                top: 6,
                                                right: 6,
                                                paddingVertical: 4,
                                                paddingHorizontal: 8,
                                                borderRadius: 999,
                                                backgroundColor: 'rgba(15,23,42,0.8)',
                                            }}
                                            onPress={() => deleteImage(uri)}
                                        >
                                            <Text style={{ color: '#fecaca', fontSize: 12, fontWeight: '600' }}>Delete</Text>
                                        </TouchableOpacity>
                                    </View>
                                ))}
                            </View>
                        )}

                        {images.length > 0 && (
                            <View style={{ marginTop: 24 }}>
                                <Text style={styles.inputLabel}>Additional Info (Optional)</Text>
                                <TextInput
                                    style={styles.extraInfoInput}
                                    placeholder="e.g. This is a limited edition version, or focus on durability..."
                                    placeholderTextColor="#64748b"
                                    multiline
                                    numberOfLines={3}
                                    value={extraInfo}
                                    onChangeText={setExtraInfo}
                                />
                                <TouchableOpacity
                                    style={[styles.cameraButton, { marginTop: 12 }]}
                                    onPress={askAboutAll}
                                    disabled={asking}
                                >
                                    {asking ? (
                                        <ActivityIndicator color="#0f172a" />
                                    ) : (
                                        <Text style={styles.cameraButtonText}>Ask About All Photos</Text>
                                    )}
                                </TouchableOpacity>
                            </View>
                        )}

                        {answer && (
                            <View style={styles.aiCard}>
                                <View style={styles.aiHeaderContainer}>
                                    <Text style={styles.aiTitle}>Analysis Results</Text>
                                    <Text style={styles.aiSubtitle}>Based on your captured photos</Text>
                                </View>

                                {answer.product_description && (
                                    <View style={styles.descriptionSection}>
                                        <Text style={styles.descriptionTitle}>{answer.product_description.name}</Text>
                                        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12 }}>
                                            <Text style={{ color: '#94a3b8', fontSize: 13 }}>{answer.product_description.brand} • </Text>
                                            <Text style={{ color: '#38bdf8', fontSize: 13, fontWeight: '600' }}>{answer.product_description.category}</Text>
                                        </View>

                                        <Text style={styles.descriptionSubTitle}>Why Buy This Product?</Text>
                                        {answer.product_description.purchase_purposes?.map((point: string, i: number) => (
                                            <View key={i} style={styles.purposeItem}>
                                                <Ionicons name="checkmark-circle" size={18} color="#10b981" />
                                                <Text style={styles.purposeText}>{point}</Text>
                                            </View>
                                        ))}

                                        {answer.product_description.why_we_need_this && (
                                            <View style={styles.necessityBox}>
                                                <Text style={{ color: '#3182ce', fontWeight: '800', fontSize: 12, marginBottom: 4, textTransform: 'uppercase' }}>Why You Need This</Text>
                                                <Text style={styles.necessityText}>{answer.product_description.why_we_need_this}</Text>
                                            </View>
                                        )}
                                    </View>
                                )}

                                <View style={styles.aiHeaderContainer}>
                                    <Text style={styles.aiTitle}>Market Comparison</Text>
                                    <Text style={styles.aiSubtitle}>Comparing with top competitors in India</Text>
                                </View>

                                {answer.market_comparison ? (
                                    <ScrollView horizontal showsHorizontalScrollIndicator={true} style={styles.tableScrollView}>
                                        <View style={styles.tableContainer}>
                                            {/* Legend Column */}
                                            <View style={styles.legendColumn}>
                                                <View style={[styles.bannerCell, { height: 40 }]} />
                                                <View style={styles.titleCell}>
                                                    <Text style={styles.legendText}>Title</Text>
                                                </View>
                                                {answer.market_comparison.dynamic_headers.map((header: string) => (
                                                    <View key={header} style={styles.legendCell}>
                                                        <Text style={styles.legendText}>{header}</Text>
                                                    </View>
                                                ))}
                                                <View style={styles.legendCell}>
                                                    <Text style={styles.legendText}>Price (₹)</Text>
                                                </View>
                                            </View>

                                            {/* Product Columns */}
                                            {answer.market_comparison.products.map((p: any, idx: number) => (
                                                <View key={idx} style={styles.productColumn}>
                                                    <View style={[styles.bannerCell, p.banner?.includes('Choice') ? styles.bestChoiceBanner : p.banner?.includes('Price') ? styles.bestPriceBanner : null]}>
                                                        {p.banner && <Text style={styles.bannerText}>{p.banner}</Text>}
                                                    </View>

                                                    <View style={styles.titleCell}>
                                                        <Text style={styles.productTitleText}>{p.product_name}</Text>
                                                    </View>

                                                    {answer.market_comparison.dynamic_headers.map((header: string) => {
                                                        const val = p.attributes[header] || '-';
                                                        return (
                                                            <View key={header} style={styles.productCell}>
                                                                {val.startsWith('boolean: true') ? (
                                                                    <Ionicons name="checkmark-circle" size={20} color="#10b981" />
                                                                ) : val.startsWith('boolean: false') ? (
                                                                    <Ionicons name="close-circle" size={20} color="#ef4444" />
                                                                ) : val.startsWith('rating:') ? (
                                                                    <View style={styles.ratingRow}>
                                                                        {[1, 2, 3, 4, 5].map((s) => (
                                                                            <Ionicons
                                                                                key={s}
                                                                                name={s <= Math.round(parseFloat(val.split(':')[1])) ? "star" : "star-outline"}
                                                                                size={14}
                                                                                color="#fbbf24"
                                                                            />
                                                                        ))}
                                                                    </View>
                                                                ) : (
                                                                    <Text style={styles.cellText}>{val}</Text>
                                                                )}
                                                            </View>
                                                        );
                                                    })}

                                                    <View style={styles.productCell}>
                                                        <Text style={styles.priceText}>{p.price}</Text>
                                                    </View>
                                                </View>
                                            ))}
                                        </View>
                                    </ScrollView>
                                ) : (
                                    <View style={{ padding: 20 }}>
                                        <Text style={{ color: '#334155' }}>{answer.raw || JSON.stringify(answer)}</Text>
                                    </View>
                                )}

                                {answer.final_verdict && (
                                    <View style={styles.verdictSection}>
                                        <Text style={styles.verdictTitle}>Final Verdict</Text>
                                        <View style={styles.verdictItem}>
                                            <View style={styles.verdictDot} />
                                            <Text style={styles.verdictText}>
                                                <Text style={{ fontWeight: '700' }}>Winner: {answer.final_verdict.recommended_product}</Text>
                                            </Text>
                                        </View>
                                        {answer.final_verdict.reason_to_buy?.map((r: string, i: number) => (
                                            <View key={i} style={styles.verdictItem}>
                                                <View style={styles.verdictDot} />
                                                <Text style={styles.verdictText}>{r}</Text>
                                            </View>
                                        ))}
                                    </View>
                                )}

                                <View style={styles.aiFooter}>
                                    <Text style={styles.aiFooterText}>
                                        Note: This is an AI-generated comparison. Prices, features, and availability may not be real-time or accurate.
                                    </Text>
                                </View>
                            </View>
                        )}
                    </ScrollView>
                </View>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
}
