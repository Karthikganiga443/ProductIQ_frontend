import { StyleSheet } from 'react-native';

export const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#f8fafc',
    },
    gradient: {
        flex: 1,
        padding: 24,
        justifyContent: 'center',
    },
    headerContainer: {
        marginBottom: 40,
        alignItems: 'center',
    },
    title: {
        fontSize: 28,
        fontWeight: '800',
        color: '#0f172a',
        textAlign: 'center',
    },
    subtitle: {
        fontSize: 16,
        color: '#64748b',
        marginTop: 12,
        textAlign: 'center',
        lineHeight: 24,
    },
    otpContainer: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginVertical: 40,
    },
    otpInput: {
        width: 50,
        height: 65,
        backgroundColor: '#ffffff',
        borderRadius: 12,
        borderWidth: 2,
        borderColor: '#e2e8f0',
        color: '#0f172a',
        fontSize: 24,
        fontWeight: '700',
        textAlign: 'center',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.05,
        elevation: 1,
    },
    button: {
        borderRadius: 16,
        overflow: 'hidden',
        shadowColor: '#2563eb', // Royal blue from logo
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 8,
        elevation: 5,
    },
    buttonGradient: {
        padding: 20,
        alignItems: 'center',
        justifyContent: 'center',
    },
    buttonText: {
        color: '#ffffff',
        fontSize: 18,
        fontWeight: '800',
        letterSpacing: 0.5,
    },
    resendContainer: {
        marginTop: 32,
        alignItems: 'center',
    },
    resendText: {
        color: '#475569',
        fontSize: 14,
    },
    resendLink: {
        color: '#2563eb', // Royal blue from logo
        fontWeight: '600',
        marginTop: 8,
    },
});
