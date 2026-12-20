import React from 'react'
import { View, Text, StyleSheet, Modal, TouchableOpacity, Animated } from 'react-native'
import { colors, spacing } from '../lib/theme'
import { Ionicons } from '@expo/vector-icons'

interface ErrorAlertModalProps {
  visible: boolean
  onClose: () => void
  title?: string
  message: string
  subMessage?: string
}

export function ErrorAlertModal({ visible, onClose, title = 'Login Error', message, subMessage }: ErrorAlertModalProps) {
  const [pulseAnim] = React.useState(new Animated.Value(1))

  React.useEffect(() => {
    if (visible) {
      const animation = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.3,
            duration: 1000,
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 1000,
            useNativeDriver: true,
          }),
        ])
      )
      animation.start()
      return () => animation.stop()
    }
  }, [visible, pulseAnim])

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.modalContainer}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerContent}>
              <Text style={styles.headerTitle}>BM360</Text>
              <Text style={styles.headerSubtitle}>BHARAT MANDAPAM</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeButton}>
              <Ionicons name="close" size={24} color="#fff" />
            </TouchableOpacity>
          </View>

          {/* Content */}
          <View style={styles.content}>
            {/* Error Icon with Pulse */}
            <View style={styles.iconContainer}>
              <Animated.View style={[styles.pulseCircle, { transform: [{ scale: pulseAnim }] }]} />
              <View style={styles.errorIcon}>
                <Ionicons name="alert" size={48} color="#fff" />
              </View>
            </View>

            {/* Validation Notice Badge */}
            <View style={styles.validationBadge}>
              <Text style={styles.validationText}>VALIDATION NOTICE</Text>
            </View>

            {/* Title */}
            <Text style={styles.errorTitle}>{title}</Text>

            {/* Message Box */}
            <View style={styles.messageBox}>
              <Text style={styles.messageText}>{message}</Text>
            </View>

            {/* Operational Log */}
            <View style={styles.operationalLog}>
              <Ionicons name="checkmark-circle" size={14} color={colors.success} />
              <Text style={styles.operationalLogText}>BHARAT MANDAPAM 360 • OPERATIONAL LOG</Text>
            </View>

            {/* Okay Button */}
            <TouchableOpacity onPress={onClose} style={styles.okButton}>
              <Text style={styles.okButtonText}>Okay, Got It</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  )
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
  },
  modalContainer: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: '#fff',
    borderRadius: 20,
    overflow: 'hidden',
    elevation: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
  },
  header: {
    backgroundColor: '#0b3c4a',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerContent: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#fff',
    letterSpacing: 1,
  },
  headerSubtitle: {
    fontSize: 11,
    color: 'rgba(255, 255, 255, 0.8)',
    marginTop: 2,
  },
  closeButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    padding: spacing.xl,
    alignItems: 'center',
  },
  iconContainer: {
    position: 'relative',
    width: 100,
    height: 100,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  pulseCircle: {
    position: 'absolute',
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: 'rgba(239, 68, 68, 0.2)',
  },
  errorIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#ef4444',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#ef4444',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 5,
  },
  validationBadge: {
    backgroundColor: '#ef4444',
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 6,
    marginBottom: spacing.md,
  },
  validationText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#fff',
    letterSpacing: 1,
  },
  errorTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#000',
    marginBottom: spacing.md,
  },
  messageBox: {
    backgroundColor: '#f3f4f6',
    borderRadius: 12,
    padding: spacing.md,
    width: '100%',
    marginBottom: spacing.md,
  },
  messageText: {
    fontSize: 14,
    color: '#6b7280',
    textAlign: 'center',
    lineHeight: 20,
  },
  operationalLog: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: spacing.xl,
  },
  operationalLogText: {
    fontSize: 11,
    color: '#6b7280',
    fontWeight: '500',
  },
  okButton: {
    backgroundColor: '#0b3c4a',
    paddingHorizontal: spacing.xl,
    paddingVertical: 14,
    borderRadius: 12,
    width: '100%',
    alignItems: 'center',
  },
  okButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#fff',
  },
})
