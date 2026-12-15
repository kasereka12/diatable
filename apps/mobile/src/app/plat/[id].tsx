import { useMemo, useState } from 'react'
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, Switch, TextInput, View } from 'react-native'
import { Redirect, useLocalSearchParams } from 'expo-router'
import { Image } from 'expo-image'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import {
  ALLERGENS,
  DEFAULT_DISH_CATEGORY,
  DIETARY_TAGS,
  dishDraftFrom,
  dishRowFromDraft,
  draftsFromOptionGroups,
  fetchOptionGroups,
  toOptionGroups,
  type DishDraft,
  type OptionGroupDraft,
} from '@diatable/core'
import { useSession } from '@/auth/SessionProvider'
import { choosePhoto } from '@/features/trust/photo'
import { DishOptionsEditor } from '@/features/vendor/DishOptionsEditor'
import { DishOptionsError, DishPhotoError, useDeleteDish, useSaveDish, useVendorMenu } from '@/features/vendor/useVendor'
import { goBack } from '@/lib/navigation'
import { supabase } from '@/lib/supabase'
import { layout, makeStyles, MAX_FONT_SCALE, radii, space, typeScale, useColors } from '@/theme'
import { Button } from '@/ui/Button'
import { Icon } from '@/ui/Icon'
import { Camera, Check, Plus, Trash2 } from '@/ui/icons'
import { ScreenHeader } from '@/ui/ScreenHeader'
import { Text } from '@/ui/Text'
import { TextField } from '@/ui/TextField'
import { showToast } from '@/ui/Toast'

const WEEK = ['1', '2', '3', '4', '5', '6', '0'] // Monday first

/**
 * Add or edit a dish of the vendor's table: /plat/nouveau?table=… or
 * /plat/<dish id>?table=…. Same fields and rules as the web dashboard
 * (vendor price, prep window required, promo, diet, allergens, weekly day,
 * portions, option groups). Options are saved only when edited.
 */
export default function DishEditorScreen() {
  const styles = useStyles()
  const colors = useColors()
  const { t } = useTranslation()
  const { session, role } = useSession()
  const params = useLocalSearchParams<{ id: string; table: string; category?: string }>()
  const restaurantId = params.table ?? ''
  const isNew = params.id === 'nouveau'
  const { menu } = useVendorMenu(restaurantId || undefined)
  const dish = isNew ? null : menu.data?.find(d => d.id === params.id) ?? null
  const save = useSaveDish(restaurantId)
  const remove = useDeleteDish(restaurantId)

  // The form starts from the dish (or a blank dish) and keeps the vendor's
  // edits once they type: a menu refetch does not overwrite them.
  const [edited, setEdited] = useState<DishDraft | null>(null)
  const initial = useMemo(
    () => (isNew ? dishDraftFrom(null, params.category || DEFAULT_DISH_CATEGORY) : dish ? dishDraftFrom(dish) : null),
    [isNew, dish, params.category],
  )
  const draft = edited ?? initial
  const [photo, setPhoto] = useState<string | null>(null)
  const [newCategory, setNewCategory] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const options = useQuery({
    queryKey: ['dish-options', params.id],
    queryFn: () => fetchOptionGroups(supabase, params.id),
    enabled: !isNew && !!params.id,
  })
  // Option groups: null until the vendor changes them (then they are saved).
  const [optionEdits, setOptionEdits] = useState<OptionGroupDraft[] | null>(null)
  const optionDrafts = optionEdits ?? (isNew ? [] : options.data ? draftsFromOptionGroups(options.data) : null)

  const categories = useMemo(() => {
    const set = new Set((menu.data ?? []).map(d => d.category).filter(Boolean))
    if (set.size === 0) set.add(DEFAULT_DISH_CATEGORY)
    return [...set]
  }, [menu.data])

  if (!session) return <Redirect href="/connexion" />
  if (role && role !== 'vendor') return <Redirect href="/" />

  const update = (change: (d: DishDraft) => DishDraft) => setEdited(prev => {
    const base = prev ?? initial
    return base ? change(base) : prev
  })
  const set = <K extends keyof DishDraft>(key: K, value: DishDraft[K]) => update(d => ({ ...d, [key]: value }))
  const toggleIn = (key: 'dietaryTags' | 'allergens', value: string) =>
    update(d => ({ ...d, [key]: d[key].includes(value) ? d[key].filter(v => v !== value) : [...d[key], value] }))

  const submit = async () => {
    if (!draft) return
    setError(null)
    const checked = dishRowFromDraft(draft)
    if ('error' in checked) { setError(t(checked.error)); return }
    const parsedOptions = optionEdits ? toOptionGroups(optionEdits) : null
    if (parsedOptions && 'error' in parsedOptions) { setError(t(parsedOptions.error)); return }
    try {
      await save.mutateAsync({ dishId: isNew ? null : params.id, row: checked.row, photoUri: photo, optionGroups: parsedOptions?.groups })
      showToast({ text: t(isNew ? 'mobile.vendor_menu.added' : 'mobile.vendor_menu.saved') })
      goBack('/carte')
    } catch (e) {
      if (e instanceof DishOptionsError) {
        showToast({ text: t('vd.options_save_error') })
        goBack('/carte')
      } else if (e instanceof DishPhotoError) {
        showToast({ text: t('mobile.vendor_menu.photo_error') })
        goBack('/carte')
      } else if (String((e as { message?: string })?.message ?? '').includes('plan_dish_limit')) {
        setError(t('mobile.vendor_menu.plan_limit'))
      } else {
        setError(t('mobile.vendor_menu.save_error'))
      }
    }
  }

  const confirmDelete = () => {
    if (!dish) return
    Alert.alert(t('mobile.vendor_menu.delete_title', { name: dish.name }), t('mobile.vendor_menu.delete_body'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => {
          remove.mutate(dish.id, {
            onSuccess: () => { showToast({ text: t('mobile.vendor_menu.deleted') }); goBack('/carte') },
            onError: () => setError(t('mobile.vendor_menu.save_error')),
          })
        },
      },
    ])
  }

  const pickPhoto = async () => {
    const uri = await choosePhoto(t)
    if (uri) setPhoto(uri)
  }

  const title = t(isNew ? 'vd.new_dish' : 'vd.edit_dish')
  if (!draft) {
    return (
      <SafeAreaView edges={['top']} style={styles.screen}>
        <ScreenHeader title={title} />
        {!isNew && !menu.isPending && !dish && (
          <Text variant="body" color="inkMuted" align="center" style={styles.missing}>{t('mobile.vendor_menu.not_found')}</Text>
        )}
      </SafeAreaView>
    )
  }

  const preview = photo ?? dish?.image_url ?? null

  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.screen}>
      <ScreenHeader title={title} />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Pressable
            onPress={() => void pickPhoto()}
            accessibilityRole="button"
            accessibilityLabel={preview ? t('mobile.vendor_menu.photo_change') : t('mobile.vendor_menu.photo_add')}
            style={styles.photo}
          >
            {preview ? (
              <>
                <Image source={{ uri: preview }} style={styles.photoImage} contentFit="cover" transition={150} />
                <View style={styles.photoBadge}>
                  <Icon icon={Camera} size={16} color="onAccent" />
                  <Text variant="label" color="onAccent">{t('mobile.vendor_menu.photo_change')}</Text>
                </View>
              </>
            ) : (
              <View style={styles.photoEmpty}>
                <Icon icon={Camera} size="lg" color="inkSecondary" />
                <Text variant="bodyStrong" color="inkSecondary">{t('mobile.vendor_menu.photo_add')}</Text>
                <Text variant="caption" color="inkMuted" align="center">{t('mobile.vendor_menu.photo_hint')}</Text>
              </View>
            )}
          </Pressable>

          <TextField label={t('vd.dish_name')} value={draft.name} onChangeText={v => set('name', v)} maxLength={120} placeholder={t('mobile.vendor_menu.name_placeholder')} />

          <View style={styles.pair}>
            <View style={styles.flex}>
              <TextField label={t('mobile.vendor_menu.price')} value={draft.price} onChangeText={v => set('price', v)} keyboardType="decimal-pad" placeholder="0" />
            </View>
            <View style={styles.flex}>
              <TextField label={t('mobile.vendor_menu.promo')} value={draft.promoPrice} onChangeText={v => set('promoPrice', v)} keyboardType="decimal-pad" placeholder="—" />
            </View>
          </View>
          <Text variant="caption" color="inkMuted" style={styles.hint}>{t('vd.promo_price_hint')}</Text>

          <View style={styles.block}>
            <Text variant="meta" color="inkSecondary">{t('vd.dish_category')}</Text>
            <View style={styles.chips}>
              {categories.map(c => (
                <Chip key={c} label={c} active={!newCategory && draft.category === c} onPress={() => { setNewCategory(false); set('category', c) }} />
              ))}
              <Chip label={t('mobile.vendor_menu.new_category')} icon={Plus} active={newCategory} onPress={() => { setNewCategory(true); set('category', '') }} />
            </View>
            {newCategory && (
              <TextField label={t('mobile.vendor_menu.category_name')} value={draft.category} onChangeText={v => set('category', v)} maxLength={60} autoFocus placeholder={t('mobile.vendor_menu.category_placeholder')} />
            )}
          </View>

          <View style={styles.block}>
            <Text variant="meta" color="inkSecondary">{t('vd.dish_description')}</Text>
            <Area value={draft.description} onChange={v => set('description', v)} max={500} label={t('vd.dish_description')} placeholder={t('mobile.vendor_menu.description_placeholder')} />
          </View>

          <View style={styles.block}>
            <Text variant="title">{t('mobile.vendor_menu.prep_title')}</Text>
            <Text variant="caption" color="inkMuted">{t('vd.prep_time_hint')}</Text>
            <View style={styles.pair}>
              <View style={styles.flex}>
                <TextField label={t('mobile.vendor_menu.prep_min')} value={draft.prepMin} onChangeText={v => set('prepMin', v.replace(/\D/g, ''))} keyboardType="number-pad" placeholder="15" maxLength={3} />
              </View>
              <View style={styles.flex}>
                <TextField label={t('mobile.vendor_menu.prep_max')} value={draft.prepMax} onChangeText={v => set('prepMax', v.replace(/\D/g, ''))} keyboardType="number-pad" placeholder="30" maxLength={3} />
              </View>
            </View>
          </View>

          <View style={styles.block}>
            <Text variant="title">{t('vd.dish_tags')}</Text>
            <View style={styles.chips}>
              {DIETARY_TAGS.map(tag => (
                <Chip key={tag} label={t(`mobile.dish_info.tag_${tag}`)} active={draft.dietaryTags.includes(tag)} onPress={() => toggleIn('dietaryTags', tag)} toggle />
              ))}
            </View>
          </View>

          <View style={styles.block}>
            <Text variant="title">{t('vd.dish_allergens')}</Text>
            <Text variant="caption" color="inkMuted">{t('vd.dish_allergens_hint')}</Text>
            <View style={styles.chips}>
              {ALLERGENS.map(a => (
                <Chip key={a} label={capitalize(t(`mobile.dish_info.allergen_${a}`))} active={draft.allergens.includes(a)} onPress={() => toggleIn('allergens', a)} toggle />
              ))}
            </View>
          </View>

          <View style={styles.block}>
            <Text variant="title">{t('vd.dish_explanation')}</Text>
            <Text variant="caption" color="inkMuted">{t('vd.dish_explanation_hint')}</Text>
            <Area value={draft.explanation} onChange={v => set('explanation', v)} max={300} label={t('vd.dish_explanation')} placeholder={t('vd.dish_explanation_placeholder')} />
            <TextField label={t('vd.dish_eaten_with')} value={draft.eatenWith} onChangeText={v => set('eatenWith', v)} maxLength={120} placeholder={t('vd.dish_eaten_with_placeholder')} />
          </View>

          <View style={styles.block}>
            <Text variant="title">{t('vd.dish_weekly')}</Text>
            <Text variant="caption" color="inkMuted">{t('vd.dish_weekly_hint')}</Text>
            <View style={styles.chips}>
              <Chip label={t('vd.dish_weekly_none')} active={draft.weeklyDay === ''} onPress={() => set('weeklyDay', '')} />
              {WEEK.map(d => (
                <Chip key={d} label={capitalize(t(`mobile.rendezvous.day_${d}`))} active={draft.weeklyDay === d} onPress={() => set('weeklyDay', d)} />
              ))}
            </View>
            <TextField label={t('vd.dish_portions')} value={draft.portions} onChangeText={v => set('portions', v.replace(/\D/g, ''))} keyboardType="number-pad" placeholder={t('vd.dish_portions_placeholder')} maxLength={3} />
          </View>

          <View style={styles.switchRow}>
            <View style={styles.flex}>
              <Text variant="bodyStrong">{t('vd.popular_label')}</Text>
              <Text variant="caption" color="inkMuted">{t('mobile.vendor_menu.popular_hint')}</Text>
            </View>
            <Switch
              value={draft.isPopular}
              onValueChange={v => set('isPopular', v)}
              trackColor={{ true: colors.success, false: colors.surfacePressed }}
              accessibilityLabel={t('vd.popular_label')}
            />
          </View>

          <View style={styles.block}>
            <Text variant="title">{t('vd.options_title')}</Text>
            <Text variant="caption" color="inkMuted">{t('vd.options_hint')}</Text>
            {optionDrafts ? (
              <DishOptionsEditor value={optionDrafts} onChange={setOptionEdits} />
            ) : options.isError ? (
              <View style={styles.note}>
                <Text variant="meta" color="inkSecondary">{t('mobile.vendor_menu.options_error')}</Text>
                <Button block={false} variant="secondary" label={t('mobile.home.retry')} onPress={() => void options.refetch()} />
              </View>
            ) : (
              <Text variant="meta" color="inkMuted">{t('common.loading')}</Text>
            )}
          </View>

          {!isNew && dish && (
            <Pressable onPress={confirmDelete} accessibilityRole="button" style={styles.delete} hitSlop={6}>
              <Icon icon={Trash2} size={18} color="danger" />
              <Text variant="label" color="danger">{t('mobile.vendor_menu.delete')}</Text>
            </Pressable>
          )}
        </ScrollView>
        <View style={styles.footer}>
          {error && <Text variant="meta" color="danger" style={styles.error}>{error}</Text>}
          <Button large label={t(isNew ? 'mobile.vendor_menu.add' : 'common.save')} loading={save.isPending} disabled={remove.isPending} onPress={() => void submit()} />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

function Chip({ label, active, onPress, toggle, icon }: { label: string; active: boolean; onPress: () => void; toggle?: boolean; icon?: typeof Plus }) {
  const styles = useStyles()
  const tone = active ? 'onAccent' : 'ink'
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole={toggle ? 'checkbox' : 'radio'}
      accessibilityState={toggle ? { checked: active } : { selected: active }}
      hitSlop={4}
      style={({ pressed }) => [styles.chip, active && styles.chipActive, pressed && styles.pressed]}
    >
      {active && toggle ? <Icon icon={Check} size={14} color={tone} /> : icon ? <Icon icon={icon} size={14} color={tone} /> : null}
      <Text variant="label" color={tone}>{label}</Text>
    </Pressable>
  )
}

/** Multi-line field in the same grey style as TextField. */
function Area({ value, onChange, max, label, placeholder }: { value: string; onChange: (v: string) => void; max: number; label: string; placeholder?: string }) {
  const styles = useStyles()
  const colors = useColors()
  const [focused, setFocused] = useState(false)
  return (
    <TextInput
      accessibilityLabel={label}
      value={value}
      onChangeText={onChange}
      maxLength={max}
      multiline
      textAlignVertical="top"
      placeholder={placeholder}
      placeholderTextColor={colors.inkMuted}
      selectionColor={colors.accent}
      maxFontSizeMultiplier={MAX_FONT_SCALE}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={[styles.area, focused && styles.areaFocused]}
    />
  )
}

const useStyles = makeStyles(colors => ({
  screen: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  content: { paddingHorizontal: layout.gutter, paddingTop: space[2], paddingBottom: space[8], gap: space[5] },
  missing: { padding: space[6] },
  photo: { aspectRatio: 4 / 3, borderRadius: radii.lg, overflow: 'hidden', backgroundColor: colors.surface },
  photoImage: { width: '100%', height: '100%' },
  photoEmpty: {
    flex: 1, alignItems: 'center', justifyContent: 'center', gap: space[2], padding: space[4],
    borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.line, borderRadius: radii.lg,
  },
  photoBadge: {
    position: 'absolute', right: space[3], bottom: space[3], flexDirection: 'row', alignItems: 'center', gap: space[1],
    paddingHorizontal: space[3], paddingVertical: space[2], borderRadius: radii.pill, backgroundColor: 'rgba(0,0,0,0.55)',
  },
  pair: { flexDirection: 'row', gap: space[3] },
  hint: { marginTop: -space[3] },
  block: { gap: space[2] },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: space[1], minHeight: 36,
    paddingHorizontal: space[3], borderRadius: radii.pill, backgroundColor: colors.surface,
  },
  chipActive: { backgroundColor: colors.ink },
  pressed: { opacity: 0.7 },
  area: {
    ...typeScale.body, color: colors.ink, minHeight: 96, padding: space[4],
    borderRadius: radii.md, borderWidth: 1.5, borderColor: 'transparent', backgroundColor: colors.surface,
  },
  areaFocused: { borderColor: colors.ink, backgroundColor: colors.background },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: space[3], padding: space[4], borderRadius: radii.lg, backgroundColor: colors.surface },
  note: { gap: space[1], padding: space[4], borderRadius: radii.lg, backgroundColor: colors.surface },
  delete: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space[2], paddingVertical: space[3] },
  footer: { paddingHorizontal: layout.gutter, paddingVertical: space[3], gap: space[2], borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.background },
  error: { textAlign: 'center' },
}))
