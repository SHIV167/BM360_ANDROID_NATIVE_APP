import React, { useState } from 'react'
import {
  View, Text, StyleSheet, TouchableOpacity, Image, ScrollView,
  Alert, Modal, ActivityIndicator,
} from 'react-native'
import { colors, spacing } from '../lib/theme'
import { Ionicons } from '@expo/vector-icons'
import * as ImagePicker from 'expo-image-picker'
import AsyncStorage from '@react-native-async-storage/async-storage'

interface ProfileScreenProps {
  me: any
  session: any
  myZones: string[]
  onLogout: () => void
}

export function ProfileScreen({ me, session, myZones, onLogout }: ProfileScreenProps) {
  const [profileImage, setProfileImage] = useState<string | null>(null)
  const [showImagePicker, setShowImagePicker] = useState(false)
  const [uploading, setUploading] = useState(false)

  const imageKey = `bm360_profile_image_${session?.uid || session?.staffId || 'user'}`

  // Load saved profile image for this user
  React.useEffect(() => {
    AsyncStorage.getItem(imageKey).then(setProfileImage)
  }, [imageKey])

  const pickImage = async (source: 'camera' | 'gallery') => {
    setShowImagePicker(false)
    setUploading(true)
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync()
      if (!perm.granted) {
        Alert.alert('Permission Required', 'Please grant camera/library permissions to upload profile image')
        setUploading(false)
        return
      }

      let result
      if (source === 'camera') {
        result = await ImagePicker.launchCameraAsync({
          mediaTypes: ['images'],
          quality: 0.7,
          allowsEditing: true,
          aspect: [1, 1],
        })
      } else {
        result = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ['images'],
          quality: 0.7,
          allowsEditing: true,
          aspect: [1, 1],
        })
      }

      if (!result.canceled && result.assets?.[0]) {
        setProfileImage(result.assets[0].uri)
        await AsyncStorage.setItem(imageKey, result.assets[0].uri)
      }
    } catch {
      Alert.alert('Error', 'Failed to pick image')
    } finally {
      setUploading(false)
    }
  }

  const removeImage = async () => {
    Alert.alert(
      'Remove Profile Photo',
      'Are you sure you want to remove your profile photo?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: async () => {
            setProfileImage(null)
            await AsyncStorage.removeItem(imageKey)
          },
        },
      ]
    )
  }

  const initials = (me.name || 'User')
    .split(' ')
    .map((w: string) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

  return (
    <ScrollView style={styles.container}>
      {/* Profile Image Section */}
      <View style={styles.profileSection}>
        <TouchableOpacity onPress={() => setShowImagePicker(true)} style={styles.profileImageContainer}>
          {profileImage ? (
            <>
              <Image source={{ uri: profileImage }} style={styles.profileImage} />
              <TouchableOpacity onPress={removeImage} style={styles.removeImageButton}>
                <Ionicons name="close-circle" size={24} color="#fff" />
              </TouchableOpacity>
            </>
          ) : (
            <>
              <View style={styles.profileImagePlaceholder}>
                <Text style={styles.profileImageText}>{initials}</Text>
              </View>
              <View style={styles.cameraOverlay}>
                <Ionicons name="camera" size={20} color="#fff" />
              </View>
            </>
          )}
        </TouchableOpacity>
        <Text style={styles.profileName}>{me.name || 'User Name'}</Text>
        <Text style={styles.profileRole}>{me.role || 'Agency Staff'}</Text>
      </View>

      {/* Role & Assignment Card */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Role & Assignment</Text>
        <View style={styles.divider} />
        <DetailRow label="Organisation" value={me.agency || 'Soni Facility Management'} />
        <DetailRow label="Operational Zone" value={myZones.join(', ') || 'All Zones'} />
        <DetailRow label="Description" value="Field supervision and verification" />
      </View>

      {/* Personal & Account Info Card */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Personal & Account Info</Text>
        <View style={styles.divider} />
        <DetailRow label="Login ID" value={session?.uid || me?.username || '—'} />
        <DetailRow label="Mobile Number" value={session?.phone || me?.phone || '—'} />
        <DetailRow label="Tenant Name" value="Bharat Mandapam 360 Operations" />
        <DetailRow label="Timezone" value="Asia/Kolkata" />
      </View>

      {/* Logout Button */}
      <TouchableOpacity onPress={onLogout} style={styles.logoutButton}>
        <Ionicons name="log-out-outline" size={20} color="#fff" />
        <Text style={styles.logoutButtonText}>Log Out from Account</Text>
      </TouchableOpacity>

      {/* Image Picker Modal */}
      <Modal visible={showImagePicker} transparent animationType="fade" onRequestClose={() => setShowImagePicker(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Upload Profile Photo</Text>
            <TouchableOpacity onPress={() => pickImage('camera')} style={styles.modalOption}>
              <Ionicons name="camera" size={24} color={colors.primary} />
              <Text style={styles.modalOptionText}>Take Photo</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => pickImage('gallery')} style={styles.modalOption}>
              <Ionicons name="images" size={24} color={colors.primary} />
              <Text style={styles.modalOptionText}>Choose from Gallery</Text>
            </TouchableOpacity>
            {profileImage && (
              <TouchableOpacity onPress={removeImage} style={[styles.modalOption, styles.modalOptionDanger]}>
                <Ionicons name="trash" size={24} color={colors.danger} />
                <Text style={[styles.modalOptionText, styles.modalOptionTextDanger]}>Remove Photo</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity onPress={() => setShowImagePicker(false)} style={styles.modalCancel}>
              <Text style={styles.modalCancelText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {uploading && (
        <View style={styles.loadingOverlay}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>Uploading...</Text>
        </View>
      )}
    </ScrollView>
  )
}

function DetailRow({ label, value }: { label: string; value?: string }) {
  if (!value) return null
  return (
    <View style={styles.detailRow}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue}>{value}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  profileSection: {
    backgroundColor: '#fff',
    alignItems: 'center',
    paddingVertical: spacing.xl,
    marginBottom: spacing.md,
  },
  profileImageContainer: {
    position: 'relative',
    marginBottom: spacing.md,
  },
  profileImage: {
    width: 120,
    height: 120,
    borderRadius: 60,
  },
  profileImagePlaceholder: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: '#e0f2fe',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: colors.primary,
  },
  profileImageText: {
    fontSize: 32,
    fontWeight: '800',
    color: colors.primary,
  },
  cameraOverlay: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: '#fff',
  },
  removeImageButton: {
    position: 'absolute',
    top: -5,
    right: -5,
    backgroundColor: colors.danger,
    borderRadius: 12,
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileName: {
    fontSize: 22,
    fontWeight: '800',
    color: '#000',
    marginBottom: spacing.sm,
  },
  profileRole: {
    fontSize: 15,
    fontWeight: '600',
    color: '#6b7280',
    marginBottom: spacing.md,
  },
  card: {
    backgroundColor: '#fff',
    marginHorizontal: spacing.lg,
    marginBottom: spacing.md,
    borderRadius: 16,
    padding: spacing.lg,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#000',
    marginBottom: spacing.md,
  },
  divider: {
    height: 1,
    backgroundColor: '#e5e7eb',
    marginBottom: spacing.md,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  detailLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#6b7280',
  },
  detailValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#000',
    textAlign: 'right',
    flex: 1,
    marginLeft: spacing.md,
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor: '#ef4444',
    marginHorizontal: spacing.lg,
    marginBottom: spacing.xl,
    paddingVertical: 14,
    borderRadius: 12,
  },
  logoutButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#fff',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
  },
  modalContent: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: spacing.lg,
    width: '100%',
    maxWidth: 320,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#000',
    marginBottom: spacing.md,
    textAlign: 'center',
  },
  modalOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    backgroundColor: '#f9fafb',
    borderRadius: 12,
    marginBottom: spacing.sm,
  },
  modalOptionDanger: {
    backgroundColor: '#fef2f2',
  },
  modalOptionText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#000',
  },
  modalOptionTextDanger: {
    color: colors.danger,
  },
  modalCancel: {
    marginTop: spacing.sm,
    padding: spacing.md,
    alignItems: 'center',
  },
  modalCancelText: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.primary,
  },
  loadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
    marginTop: spacing.sm,
  },
})
