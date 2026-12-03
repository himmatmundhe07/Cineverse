import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Modal,
  TextInput,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { accountService, ContributionItem } from '../../services/accountService';
import { ContributionsSkeleton } from '../skeletons/ScreenSkeletons';

interface ContributionsViewProps {
  onBack: () => void;
}

const TYPE_LABELS: Record<string, string> = {
  metadata_correction: 'Metadata Correction',
  missing_info: 'Missing Information',
  media_suggestion: 'Media Suggestion',
};

const STATUS_CONFIG: Record<string, { bg: string; text: string; label: string }> = {
  pending: { bg: '#362B10', text: '#FBBF24', label: 'Pending' },
  approved: { bg: '#10381E', text: '#4ADE80', label: 'Approved' },
  rejected: { bg: '#3A1414', text: '#F87171', label: 'Rejected' },
};

export const ContributionsView: React.FC<ContributionsViewProps> = ({ onBack }) => {
  const [contributions, setContributions] = useState<ContributionItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // New Contribution Modal
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [type, setType] = useState<'metadata_correction' | 'missing_info' | 'media_suggestion'>('metadata_correction');
  const [mediaTitle, setMediaTitle] = useState('');
  const [description, setDescription] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchContributions = async () => {
    setIsLoading(true);
    try {
      const res = await accountService.getContributions();
      setContributions(res.contributions || []);
    } catch (err) {
      console.error('Failed to fetch contributions:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchContributions();
  }, []);

  const handleSubmit = async () => {
    if (!mediaTitle.trim() || !description.trim()) {
      Alert.alert('Required Fields', 'Please enter a media title and description for your contribution.');
      return;
    }

    setIsSubmitting(true);
    try {
      await accountService.createContribution({
        type,
        mediaTitle: mediaTitle.trim(),
        description: description.trim(),
      });
      setShowSubmitModal(false);
      setMediaTitle('');
      setDescription('');
      Alert.alert('Thank You!', 'Your contribution has been submitted for verification.');
      await fetchContributions();
    } catch (err: any) {
      Alert.alert('Submission Failed', err.message || 'Could not submit contribution.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={onBack} style={styles.backBtn} activeOpacity={0.7}>
          <Ionicons name="chevron-back" size={24} color="#FFFFFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>My Contributions</Text>
        <TouchableOpacity
          onPress={() => setShowSubmitModal(true)}
          style={styles.addBtn}
          activeOpacity={0.7}
        >
          <Ionicons name="add" size={22} color="#FFFFFF" />
        </TouchableOpacity>
      </View>

      {isLoading && contributions.length === 0 ? (
        <ContributionsSkeleton />
      ) : contributions.length === 0 ? (
        <View style={styles.centerBox}>
          <Ionicons name="add-circle-outline" size={54} color="#333344" />
          <Text style={styles.emptyTitle}>No contributions yet</Text>
          <Text style={styles.emptySubtitle}>
            You haven't made any contributions yet. Help Cineverse keep metadata, cast, and schedules accurate!
          </Text>
          <TouchableOpacity
            style={styles.submitNewBtn}
            onPress={() => setShowSubmitModal(true)}
            activeOpacity={0.8}
          >
            <Text style={styles.submitNewBtnText}>+ Submit a Contribution</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.list} showsVerticalScrollIndicator={false}>
          {contributions.map((c) => {
            const statusConf = STATUS_CONFIG[c.status] || STATUS_CONFIG.pending;
            const dateStr = new Date(c.createdAt).toLocaleDateString('en-US', {
              month: 'short',
              day: 'numeric',
              year: 'numeric',
            });

            return (
              <View key={c._id} style={styles.card}>
                <View style={styles.cardTopRow}>
                  <View style={styles.typeBadge}>
                    <Text style={styles.typeBadgeText}>
                      {TYPE_LABELS[c.type] || c.type}
                    </Text>
                  </View>
                  <View style={[styles.statusBadge, { backgroundColor: statusConf.bg }]}>
                    <Text style={[styles.statusBadgeText, { color: statusConf.text }]}>
                      {statusConf.label}
                    </Text>
                  </View>
                </View>

                <Text style={styles.mediaTitle}>{c.mediaTitle}</Text>
                <Text style={styles.description}>{c.description}</Text>

                <View style={styles.cardFooter}>
                  <Text style={styles.dateText}>Submitted on {dateStr}</Text>
                  {c.adminNotes ? (
                    <Text style={styles.adminNotesText}>Note: {c.adminNotes}</Text>
                  ) : null}
                </View>
              </View>
            );
          })}
        </ScrollView>
      )}

      {/* Submit Contribution Modal */}
      <Modal visible={showSubmitModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <View style={styles.modalTopRow}>
              <Text style={styles.modalTitle}>Submit Contribution</Text>
              <TouchableOpacity onPress={() => setShowSubmitModal(false)}>
                <Ionicons name="close" size={22} color="#FFFFFF" />
              </TouchableOpacity>
            </View>

            {/* Contribution Type Selector */}
            <Text style={styles.inputLabel}>CONTRIBUTION TYPE</Text>
            <View style={styles.typeSelectorRow}>
              {(['metadata_correction', 'missing_info', 'media_suggestion'] as const).map((t) => (
                <TouchableOpacity
                  key={t}
                  style={[styles.typePill, type === t && styles.typePillActive]}
                  onPress={() => setType(t)}
                >
                  <Text style={[styles.typePillText, type === t && styles.typePillTextActive]}>
                    {TYPE_LABELS[t]}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Media Title */}
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>MOVIE OR SHOW TITLE</Text>
              <TextInput
                style={styles.textInput}
                value={mediaTitle}
                onChangeText={setMediaTitle}
                placeholder="e.g. Dhindora Season 2"
                placeholderTextColor="#666"
              />
            </View>

            {/* Description */}
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>DETAILS & CORRECTION</Text>
              <TextInput
                style={[styles.textInput, styles.textArea]}
                value={description}
                onChangeText={setDescription}
                placeholder="Describe the correction or missing information..."
                placeholderTextColor="#666"
                multiline
                numberOfLines={4}
              />
            </View>

            <TouchableOpacity
              style={[styles.primarySubmitBtn, isSubmitting && styles.btnDisabled]}
              onPress={handleSubmit}
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.primarySubmitBtnText}>Submit to Cineverse</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0B0B0F',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#161622',
  },
  backBtn: {
    padding: 4,
  },
  headerTitle: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '700',
  },
  addBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#1E1E2C',
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  emptyTitle: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
    marginTop: 16,
  },
  emptySubtitle: {
    color: '#777788',
    fontSize: 13,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 18,
    maxWidth: 280,
  },
  submitNewBtn: {
    marginTop: 20,
    backgroundColor: '#1C1C28',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#2A2A3C',
  },
  submitNewBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
  },
  list: {
    padding: 16,
    gap: 12,
  },
  card: {
    backgroundColor: '#13131A',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#20202C',
  },
  cardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  typeBadge: {
    backgroundColor: '#1C1C28',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  typeBadgeText: {
    color: '#A855F7',
    fontSize: 11,
    fontWeight: '700',
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  mediaTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 6,
  },
  description: {
    color: '#9999AA',
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 10,
  },
  cardFooter: {
    borderTopWidth: 1,
    borderTopColor: '#1A1A26',
    paddingTop: 8,
  },
  dateText: {
    color: '#666677',
    fontSize: 11,
  },
  adminNotesText: {
    color: '#FBBF24',
    fontSize: 11,
    marginTop: 4,
  },
  // Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.75)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalBox: {
    width: '100%',
    backgroundColor: '#13131A',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#242436',
    padding: 20,
  },
  modalTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalTitle: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
  },
  typeSelectorRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
  },
  typePill: {
    backgroundColor: '#161622',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#262638',
  },
  typePillActive: {
    borderColor: '#A855F7',
    backgroundColor: '#26163A',
  },
  typePillText: {
    color: '#888899',
    fontSize: 12,
    fontWeight: '600',
  },
  typePillTextActive: {
    color: '#FFFFFF',
  },
  inputGroup: {
    marginBottom: 16,
  },
  inputLabel: {
    color: '#777788',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
    marginBottom: 8,
  },
  textInput: {
    height: 46,
    backgroundColor: '#161622',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#262638',
    paddingHorizontal: 12,
    color: '#FFFFFF',
    fontSize: 14,
  },
  textArea: {
    height: 90,
    paddingTop: 10,
    textAlignVertical: 'top',
  },
  primarySubmitBtn: {
    height: 46,
    backgroundColor: '#A855F7',
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
  },
  primarySubmitBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  btnDisabled: {
    opacity: 0.5,
  },
});
