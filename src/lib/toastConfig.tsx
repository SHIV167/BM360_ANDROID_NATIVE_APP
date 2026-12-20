import React from 'react'
import { View, Text, StyleSheet, Platform } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { colors, spacing } from './theme'
import Toast, { BaseToast, ErrorToast, InfoToast } from 'react-native-toast-message'

// Custom success toast
export const toastConfig = {
  success: (props: any) => (
    <BaseToast
      {...props}
      style={styles.successToast}
      contentContainerStyle={styles.contentContainer}
      text1Style={styles.text1}
      text2Style={styles.text2}
      renderLeadingIcon={() => (
        <View style={styles.iconContainer}>
          <Ionicons name="checkmark-circle" size={24} color="#fff" />
        </View>
      )}
    />
  ),
  
  error: (props: any) => (
    <ErrorToast
      {...props}
      style={styles.errorToast}
      contentContainerStyle={styles.contentContainer}
      text1Style={styles.text1}
      text2Style={styles.text2}
      renderLeadingIcon={() => (
        <View style={styles.iconContainer}>
          <Ionicons name="alert-circle" size={24} color="#fff" />
        </View>
      )}
    />
  ),
  
  info: (props: any) => (
    <InfoToast
      {...props}
      style={styles.infoToast}
      contentContainerStyle={styles.contentContainer}
      text1Style={styles.text1}
      text2Style={styles.text2}
      renderLeadingIcon={() => (
        <View style={styles.iconContainer}>
          <Ionicons name="information-circle" size={24} color="#fff" />
        </View>
      )}
    />
  ),

  // Custom validation error toast
  validation: (props: any) => (
    <View style={styles.validationToast}>
      <View style={styles.validationIconContainer}>
        <Ionicons name="warning" size={24} color="#fff" />
      </View>
      <View style={styles.validationContent}>
        <Text style={styles.validationTitle}>Validation Error</Text>
        <Text style={styles.validationMessage}>{props.text2 || props.text1}</Text>
      </View>
      <View style={styles.validationCloseIcon}>
        <Ionicons name="close" size={20} color="#fff" />
      </View>
    </View>
  ),

  // Custom warning toast
  warning: (props: any) => (
    <View style={styles.warningToast}>
      <View style={styles.warningIconContainer}>
        <Ionicons name="warning" size={24} color="#fff" />
      </View>
      <View style={styles.warningContent}>
        <Text style={styles.warningTitle}>{props.text1 || 'Warning'}</Text>
        <Text style={styles.warningMessage}>{props.text2}</Text>
      </View>
    </View>
  ),
}

const styles = StyleSheet.create({
  successToast: {
    borderLeftWidth: 6,
    borderLeftColor: colors.success,
    backgroundColor: '#fff',
    minHeight: 64,
    width: Platform.OS === 'web' ? 400 : '90%',
    maxWidth: Platform.OS === 'web' ? 500 : '95%',
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 5,
  },
  errorToast: {
    borderLeftWidth: 6,
    borderLeftColor: colors.danger,
    backgroundColor: '#fff',
    minHeight: 64,
    width: Platform.OS === 'web' ? 400 : '90%',
    maxWidth: Platform.OS === 'web' ? 500 : '95%',
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 5,
  },
  infoToast: {
    borderLeftWidth: 6,
    borderLeftColor: colors.info,
    backgroundColor: '#fff',
    minHeight: 64,
    width: Platform.OS === 'web' ? 400 : '90%',
    maxWidth: Platform.OS === 'web' ? 500 : '95%',
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 5,
  },
  contentContainer: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  iconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.success + '20',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: spacing.md,
  },
  text1: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
    marginLeft: spacing.sm,
  },
  text2: {
    fontSize: 13,
    fontWeight: '500',
    color: colors.textSecondary,
    marginLeft: spacing.sm,
    marginTop: 2,
  },
  validationToast: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fef2f2',
    borderLeftWidth: 6,
    borderLeftColor: colors.danger,
    borderRadius: 12,
    padding: spacing.md,
    minHeight: 72,
    width: Platform.OS === 'web' ? 450 : '90%',
    maxWidth: Platform.OS === 'web' ? 550 : '95%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 5,
  },
  validationIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.danger,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  validationContent: {
    flex: 1,
  },
  validationTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.danger,
    marginBottom: 2,
  },
  validationMessage: {
    fontSize: 13,
    fontWeight: '500',
    color: colors.textSecondary,
  },
  validationCloseIcon: {
    marginLeft: spacing.md,
  },
  warningToast: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fffbeb',
    borderLeftWidth: 6,
    borderLeftColor: '#f59e0b',
    borderRadius: 12,
    padding: spacing.md,
    minHeight: 72,
    width: Platform.OS === 'web' ? 400 : '90%',
    maxWidth: Platform.OS === 'web' ? 500 : '95%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 5,
  },
  warningIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#f59e0b',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  warningContent: {
    flex: 1,
  },
  warningTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#92400e',
    marginBottom: 2,
  },
  warningMessage: {
    fontSize: 13,
    fontWeight: '500',
    color: colors.textSecondary,
  },
})

// Helper function to show toast
export const showToast = (
  message: string,
  type: 'success' | 'error' | 'info' | 'validation' | 'warning' = 'success',
  title?: string
) => {
  Toast.show({
    type,
    text1: title || (type === 'validation' ? 'Validation Error' : type === 'warning' ? 'Warning' : ''),
    text2: message,
    position: 'bottom',
    bottomOffset: Platform.OS === 'web' ? 40 : 80,
    visibilityTime: 3000,
    autoHide: true,
  })
}

// Helper function to hide toast
export const hideToast = () => {
  Toast.hide()
}
