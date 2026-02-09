import { StyleSheet } from 'react-native';

export const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#0f172a',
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
        color: '#ffffff',
        textAlign: 'center',
    },
    subtitle: {
        fontSize: 16,
        color: '#94a3b8',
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
        backgroundColor: 'rgba(255, 255, 255, 0.05)',
        borderRadius: 12,
        borderWidth: 2,
        borderColor: 'rgba(255, 255, 255, 0.1)',
        color: '#ffffff',
        fontSize: 24,
        fontWeight: '700',
        textAlign: 'center',
    },
    button: {
        borderRadius: 16,
        overflow: 'hidden',
    },
    buttonGradient: {
        padding: 18,
        alignItems: 'center',
        justifyContent: 'center',
    },
    buttonText: {
        color: '#ffffff',
        fontSize: 18,
        fontWeight: '700',
    },
    resendContainer: {
        marginTop: 32,
        alignItems: 'center',
    },
    resendText: {
        color: '#64748b',
        fontSize: 14,
    },
    resendLink: {
        color: '#38bdf8',
        fontWeight: '600',
        marginTop: 8,
    },
});
