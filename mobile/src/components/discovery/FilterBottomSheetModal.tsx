import React, { useState, useEffect } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Pressable,
} from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import {
  ExploreFilterState,
  DEFAULT_EXPLORE_FILTERS,
  SORT_OPTIONS,
  MIN_REVIEWS_STEPS,
  FILTER_MODAL_GENRES,
  ALL_LANGUAGE_OPTIONS,
  DURATION_OPTIONS,
  DECADE_OPTIONS,
  AGE_RATING_STEPS,
  OTT_PLATFORM_OPTIONS,
  countActiveExploreFilters,
} from '../../constants/discovery';

interface FilterBottomSheetModalProps {
  visible: boolean;
  initialFilters: ExploreFilterState;
  onClose: () => void;
  onApply: (next: ExploreFilterState) => void;
}

export function FilterBottomSheetModal({
  visible,
  initialFilters,
  onClose,
  onApply,
}: FilterBottomSheetModalProps) {
  const [draft, setDraft] = useState<ExploreFilterState>(initialFilters);
  const [sortOpen, setSortOpen] = useState(false);
  const [langOpen, setLangOpen] = useState(false);

  useEffect(() => {
    if (visible) {
      setDraft(initialFilters);
      setSortOpen(false);
      setLangOpen(false);
    }
  }, [visible, initialFilters]);

  const activeCount = countActiveExploreFilters(draft);

  const toggleGenre = (gid: string) => {
    setDraft((prev) => {
      const exists = prev.genres.includes(gid);
      return {
        ...prev,
        genres: exists ? prev.genres.filter((x) => x !== gid) : [...prev.genres, gid],
      };
    });
  };

  const toggleOtt = (oid: string) => {
    setDraft((prev) => {
      const exists = prev.ott.includes(oid);
      return {
        ...prev,
        ott: exists ? prev.ott.filter((x) => x !== oid) : [...prev.ott, oid],
      };
    });
  };

  const handleClear = () => {
    setDraft({
      ...DEFAULT_EXPLORE_FILTERS,
    });
  };

  const selectedSortLabel =
    draft.sortBy === 'popularity'
      ? 'Select option...'
      : SORT_OPTIONS.find((s) => s.value === draft.sortBy)?.label || 'Select option...';

  const selectedLangLabel = draft.language
    ? ALL_LANGUAGE_OPTIONS.find((l) => l.code === draft.language)?.label || draft.language
    : 'Select language...';

  const minReviewsIndex = Math.max(
    0,
    MIN_REVIEWS_STEPS.findIndex((s) => s.value === draft.minReviews)
  );
  const minReviewsBadge = MIN_REVIEWS_STEPS[minReviewsIndex]?.label || 'Any Reviews';

  const ageIndex = Math.max(
    0,
    AGE_RATING_STEPS.findIndex((s) => s.value === (draft.ageMax || '18'))
  );
  const ageBadge =
    !draft.ageMax || draft.ageMax === '18' ? 'All Ages' : `Up to ${draft.ageMax}+`;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <Pressable style={styles.backdropTouch} onPress={onClose} />

        <View style={styles.sheet}>
          <View style={styles.dragHandle} />

          {/* Top Header */}
          <View style={styles.sheetHeader}>
            <View style={styles.headerLeft}>
              <Ionicons name="options-outline" size={20} color="#FFFFFF" />
              <Text style={styles.headerTitle}>Filters</Text>
              {activeCount > 0 ? (
                <View style={styles.countBadge}>
                  <Text style={styles.countBadgeText}>{activeCount}</Text>
                </View>
              ) : null}
            </View>
            <TouchableOpacity style={styles.closeBtn} onPress={onClose} activeOpacity={0.75}>
              <Ionicons name="close" size={18} color="#D1D5DB" />
            </TouchableOpacity>
          </View>

          <ScrollView
            style={styles.scrollBody}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {/* 1. SORT BY */}
            <Text style={styles.sectionLabel}>SORT BY</Text>
            <TouchableOpacity
              style={styles.dropdownBox}
              onPress={() => setSortOpen((v) => !v)}
              activeOpacity={0.75}
            >
              <Text
                style={[
                  styles.dropdownText,
                  draft.sortBy !== 'popularity' && styles.dropdownTextActive,
                ]}
              >
                {selectedSortLabel}
              </Text>
              <Ionicons
                name={sortOpen ? 'chevron-up' : 'chevron-down'}
                size={18}
                color="#9CA3AF"
              />
            </TouchableOpacity>
            {sortOpen ? (
              <View style={styles.dropdownMenu}>
                {SORT_OPTIONS.map((opt) => {
                  const active = draft.sortBy === opt.value;
                  return (
                    <TouchableOpacity
                      key={opt.value}
                      style={[styles.dropdownItem, active && styles.dropdownItemActive]}
                      onPress={() => {
                        setDraft((p) => ({ ...p, sortBy: opt.value }));
                        setSortOpen(false);
                      }}
                    >
                      <Text
                        style={[
                          styles.dropdownItemText,
                          active && styles.dropdownItemTextActive,
                        ]}
                      >
                        {opt.label}
                      </Text>
                      {active ? <Ionicons name="checkmark" size={16} color="#A855F7" /> : null}
                    </TouchableOpacity>
                  );
                })}
              </View>
            ) : null}

            <View style={styles.divider} />

            {/* 2. MINIMUM REVIEWS */}
            <Text style={styles.sectionLabel}>MINIMUM REVIEWS</Text>
            <View style={styles.sliderMetaRow}>
              <Text style={styles.sliderSubText}>Min. count:</Text>
              <View style={styles.sliderValuePill}>
                <Text style={styles.sliderValueText}>{minReviewsBadge}</Text>
              </View>
            </View>
            <View style={styles.stepTrackWrap}>
              <View style={styles.stepTrackLine} />
              <View
                style={[
                  styles.stepTrackFill,
                  { width: `${(minReviewsIndex / (MIN_REVIEWS_STEPS.length - 1)) * 100}%` },
                ]}
              />
              <View style={styles.stepsRow}>
                {MIN_REVIEWS_STEPS.map((step, idx) => {
                  const selected = idx === minReviewsIndex;
                  const passed = idx <= minReviewsIndex && minReviewsIndex > 0;
                  return (
                    <TouchableOpacity
                      key={step.value}
                      style={styles.stepHit}
                      onPress={() => setDraft((p) => ({ ...p, minReviews: step.value }))}
                      activeOpacity={0.8}
                    >
                      <View
                        style={[
                          styles.stepDot,
                          passed && styles.stepDotPassed,
                          selected && styles.stepThumb,
                        ]}
                      />
                      <Text
                        style={[styles.stepCaption, selected && styles.stepCaptionActive]}
                        numberOfLines={1}
                      >
                        {step.value === 0 ? 'Any' : step.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            <View style={styles.divider} />

            {/* 3. CONTENT TYPE */}
            <Text style={styles.sectionLabel}>CONTENT TYPE</Text>
            <View style={styles.chipWrap}>
              {(
                [
                  { value: 'movie', label: 'Movies' },
                  { value: 'tv', label: 'Shows' },
                ] as const
              ).map((ct) => {
                const active = draft.mediaType === ct.value;
                return (
                  <TouchableOpacity
                    key={ct.value}
                    style={[styles.pillBtn, active && styles.pillBtnActive]}
                    onPress={() =>
                      setDraft((p) => ({
                        ...p,
                        mediaType: p.mediaType === ct.value ? 'all' : ct.value,
                      }))
                    }
                    activeOpacity={0.75}
                  >
                    <Text style={[styles.pillBtnText, active && styles.pillBtnTextActive]}>
                      {ct.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={styles.divider} />

            {/* 4. ANIME */}
            <Text style={styles.sectionLabel}>ANIME</Text>
            <View style={styles.chipWrap}>
              {(
                [
                  { value: 'hide', label: 'Hide Anime' },
                  { value: 'only', label: 'Only Anime' },
                ] as const
              ).map((am) => {
                const active = draft.animeMode === am.value;
                return (
                  <TouchableOpacity
                    key={am.value}
                    style={[styles.pillBtn, active && styles.pillBtnActive]}
                    onPress={() =>
                      setDraft((p) => ({
                        ...p,
                        animeMode: p.animeMode === am.value ? 'all' : am.value,
                      }))
                    }
                    activeOpacity={0.75}
                  >
                    <Text style={[styles.pillBtnText, active && styles.pillBtnTextActive]}>
                      {am.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={styles.divider} />

            {/* 5. GENRE */}
            <Text style={styles.sectionLabel}>GENRE</Text>
            <View style={styles.chipWrap}>
              {FILTER_MODAL_GENRES.map((g) => {
                const active = draft.genres.includes(g.id);
                return (
                  <TouchableOpacity
                    key={g.id}
                    style={[styles.pillBtn, active && styles.pillBtnActive]}
                    onPress={() => toggleGenre(g.id)}
                    activeOpacity={0.75}
                  >
                    <View style={[styles.genreDot, { backgroundColor: g.dotColor }]} />
                    <Text style={[styles.pillBtnText, active && styles.pillBtnTextActive]}>
                      {g.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={styles.divider} />

            {/* 6. LANGUAGE */}
            <Text style={styles.sectionLabel}>LANGUAGE</Text>
            <TouchableOpacity
              style={styles.dropdownBox}
              onPress={() => setLangOpen((v) => !v)}
              activeOpacity={0.75}
            >
              <Text style={[styles.dropdownText, draft.language && styles.dropdownTextActive]}>
                {selectedLangLabel}
              </Text>
              <Ionicons
                name={langOpen ? 'chevron-up' : 'chevron-down'}
                size={18}
                color="#9CA3AF"
              />
            </TouchableOpacity>
            {langOpen ? (
              <View style={styles.langPillGrid}>
                <TouchableOpacity
                  style={[styles.smallLangPill, !draft.language && styles.pillBtnActive]}
                  onPress={() => {
                    setDraft((p) => ({ ...p, language: '' }));
                    setLangOpen(false);
                  }}
                >
                  <Text style={styles.pillBtnText}>All Languages</Text>
                </TouchableOpacity>
                {ALL_LANGUAGE_OPTIONS.map((lang) => {
                  const active = draft.language === lang.code;
                  return (
                    <TouchableOpacity
                      key={lang.code}
                      style={[styles.smallLangPill, active && styles.pillBtnActive]}
                      onPress={() => {
                        setDraft((p) => ({ ...p, language: lang.code }));
                        setLangOpen(false);
                      }}
                    >
                      <Text
                        style={[styles.pillBtnText, active && styles.pillBtnTextActive]}
                      >
                        {lang.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            ) : null}

            <View style={styles.divider} />

            {/* 7. DURATION */}
            <Text style={styles.sectionLabel}>DURATION</Text>
            <View style={styles.chipWrap}>
              {DURATION_OPTIONS.map((d) => {
                const active = draft.duration === d.value;
                return (
                  <TouchableOpacity
                    key={d.value}
                    style={[styles.pillBtn, active && styles.pillBtnActive]}
                    onPress={() =>
                      setDraft((p) => ({
                        ...p,
                        duration: p.duration === d.value ? '' : d.value,
                      }))
                    }
                    activeOpacity={0.75}
                  >
                    <Text style={[styles.pillBtnText, active && styles.pillBtnTextActive]}>
                      {d.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={styles.divider} />

            {/* 8. DECADE */}
            <Text style={styles.sectionLabel}>DECADE</Text>
            <View style={styles.chipWrap}>
              {DECADE_OPTIONS.map((dec) => {
                const active = draft.decade === dec.value;
                return (
                  <TouchableOpacity
                    key={dec.value}
                    style={[styles.pillBtn, active && styles.pillBtnActive]}
                    onPress={() =>
                      setDraft((p) => ({
                        ...p,
                        decade: p.decade === dec.value ? '' : dec.value,
                      }))
                    }
                    activeOpacity={0.75}
                  >
                    <Text style={[styles.pillBtnText, active && styles.pillBtnTextActive]}>
                      {dec.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={styles.divider} />

            {/* 9. AGE RATING */}
            <Text style={styles.sectionLabel}>AGE RATING</Text>
            <View style={styles.sliderMetaRow}>
              <Text style={styles.sliderSubText}>Age Range:</Text>
              <View style={styles.sliderValuePill}>
                <Text style={styles.sliderValueText}>{ageBadge}</Text>
              </View>
            </View>
            <View style={styles.stepTrackWrap}>
              <View style={styles.stepTrackLine} />
              <View
                style={[
                  styles.stepTrackFill,
                  { width: `${(ageIndex / (AGE_RATING_STEPS.length - 1)) * 100}%` },
                ]}
              />
              <View style={styles.stepsRow}>
                {AGE_RATING_STEPS.map((step, idx) => {
                  const selected = idx === ageIndex;
                  const passed = idx <= ageIndex;
                  return (
                    <TouchableOpacity
                      key={step.value}
                      style={styles.stepHit}
                      onPress={() => setDraft((p) => ({ ...p, ageMax: step.value }))}
                      activeOpacity={0.8}
                    >
                      <View
                        style={[
                          styles.stepDot,
                          passed && styles.stepDotPassed,
                          selected && styles.stepThumb,
                        ]}
                      />
                      <Text style={[styles.stepCaption, selected && styles.stepCaptionActive]}>
                        {step.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            <View style={styles.divider} />

            {/* 10. OTT PLATFORMS */}
            <Text style={styles.sectionLabel}>OTT</Text>
            <View style={styles.ottGrid}>
              {OTT_PLATFORM_OPTIONS.map((platform) => {
                const active = draft.ott.includes(platform.id);
                return (
                  <TouchableOpacity
                    key={platform.id}
                    style={[styles.ottCard, active && styles.ottCardActive]}
                    onPress={() => toggleOtt(platform.id)}
                    activeOpacity={0.75}
                  >
                    {platform.asset ? (
                      <Image
                        source={platform.asset}
                        style={styles.ottLogo}
                        contentFit="contain"
                      />
                    ) : (
                      <Ionicons
                        name={(platform.iconName as any) || 'tv-outline'}
                        size={18}
                        color={platform.iconColor || '#FFFFFF'}
                      />
                    )}
                    <Text
                      style={[styles.ottName, active && styles.ottNameActive]}
                      numberOfLines={1}
                    >
                      {platform.name}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </ScrollView>

          {/* Bottom Bar */}
          <View style={styles.footerBar}>
            <TouchableOpacity
              style={styles.clearBtn}
              onPress={handleClear}
              activeOpacity={0.75}
            >
              <Ionicons name="close" size={16} color="#D1D5DB" />
              <Text style={styles.clearBtnText}>Clear</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.applyBtn}
              onPress={() => onApply(draft)}
              activeOpacity={0.85}
            >
              <Text style={styles.applyBtnText}>Apply Changes</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.65)',
    justifyContent: 'flex-end',
  },
  backdropTouch: {
    flex: 1,
  },
  sheet: {
    height: '86%',
    backgroundColor: '#131318',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderWidth: 1,
    borderColor: '#24242E',
  },
  dragHandle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#3A3A48',
    marginTop: 10,
    marginBottom: 6,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#21212B',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  headerTitle: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '800',
  },
  countBadge: {
    backgroundColor: '#E5E7EB',
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  countBadgeText: {
    color: '#111827',
    fontSize: 12,
    fontWeight: '800',
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#1E1E26',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#2B2B36',
  },
  scrollBody: {
    flex: 1,
  },
  scrollContent: {
    padding: 18,
    paddingBottom: 28,
  },
  sectionLabel: {
    color: '#9CA3AF',
    fontSize: 11.5,
    fontWeight: '700',
    letterSpacing: 0.9,
    marginBottom: 12,
  },
  divider: {
    height: 1,
    backgroundColor: '#22222C',
    marginVertical: 18,
  },
  dropdownBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#1B1B22',
    borderWidth: 1,
    borderColor: '#2A2A35',
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 46,
  },
  dropdownText: {
    color: '#9CA3AF',
    fontSize: 14,
    fontWeight: '500',
  },
  dropdownTextActive: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
  dropdownMenu: {
    marginTop: 8,
    backgroundColor: '#18181F',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#2B2B36',
    overflow: 'hidden',
  },
  dropdownItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: '#22222C',
  },
  dropdownItemActive: {
    backgroundColor: 'rgba(139, 92, 246, 0.14)',
  },
  dropdownItemText: {
    color: '#D1D5DB',
    fontSize: 13.5,
  },
  dropdownItemTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  langPillGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 10,
  },
  smallLangPill: {
    backgroundColor: '#1B1B22',
    borderWidth: 1,
    borderColor: '#2A2A35',
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 10,
  },
  sliderMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  sliderSubText: {
    color: '#9CA3AF',
    fontSize: 13,
  },
  sliderValuePill: {
    backgroundColor: '#1E1E26',
    borderWidth: 1,
    borderColor: '#2E2E3A',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  sliderValueText: {
    color: '#E5E7EB',
    fontSize: 12,
    fontWeight: '600',
  },
  stepTrackWrap: {
    position: 'relative',
    paddingTop: 6,
  },
  stepTrackLine: {
    position: 'absolute',
    top: 15,
    left: 14,
    right: 14,
    height: 3,
    backgroundColor: '#2C2C38',
    borderRadius: 2,
  },
  stepTrackFill: {
    position: 'absolute',
    top: 15,
    left: 14,
    height: 3,
    backgroundColor: '#8B5CF6',
    borderRadius: 2,
  },
  stepsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  stepHit: {
    alignItems: 'center',
    minWidth: 38,
  },
  stepDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#525260',
    marginTop: 5,
    marginBottom: 8,
  },
  stepDotPassed: {
    backgroundColor: '#8B5CF6',
  },
  stepThumb: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#D1D5DB',
    borderWidth: 2,
    borderColor: '#8B5CF6',
    marginTop: 0,
    marginBottom: 3,
  },
  stepCaption: {
    color: '#9CA3AF',
    fontSize: 11.5,
    fontWeight: '600',
  },
  stepCaptionActive: {
    color: '#FFFFFF',
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  pillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: '#1B1B22',
    borderWidth: 1,
    borderColor: '#2B2B36',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  pillBtnActive: {
    backgroundColor: 'rgba(139, 92, 246, 0.2)',
    borderColor: '#8B5CF6',
  },
  pillBtnText: {
    color: '#E5E7EB',
    fontSize: 13.5,
    fontWeight: '600',
  },
  pillBtnTextActive: {
    color: '#FFFFFF',
  },
  genreDot: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
  },
  ottGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 10,
  },
  ottCard: {
    width: '48.4%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#1B1B22',
    borderWidth: 1,
    borderColor: '#2B2B36',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  ottCardActive: {
    backgroundColor: 'rgba(139, 92, 246, 0.2)',
    borderColor: '#8B5CF6',
  },
  ottLogo: {
    width: 22,
    height: 22,
    borderRadius: 5,
  },
  ottName: {
    color: '#E5E7EB',
    fontSize: 13.5,
    fontWeight: '600',
    flex: 1,
  },
  ottNameActive: {
    color: '#FFFFFF',
  },
  footerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: '#22222C',
    backgroundColor: '#131318',
  },
  clearBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#1B1B22',
    borderWidth: 1,
    borderColor: '#2B2B36',
    borderRadius: 12,
    paddingHorizontal: 16,
    height: 46,
  },
  clearBtnText: {
    color: '#E5E7EB',
    fontSize: 14,
    fontWeight: '600',
  },
  applyBtn: {
    flex: 1,
    backgroundColor: '#8B1FFF',
    borderRadius: 12,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
  },
  applyBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
});
