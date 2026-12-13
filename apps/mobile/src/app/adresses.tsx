import { ActivityIndicator, Alert, FlatList, Pressable, View } from 'react-native'
import { Redirect } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useTranslation } from 'react-i18next'
import { toastActionFailed } from '@/lib/actionFailed'
import { useSession } from '@/auth/SessionProvider'
import { useAddresses } from '@/features/addresses/useAddresses'
import { layout, makeStyles, space, useColors } from '@/theme'
import { Icon } from '@/ui/Icon'
import { MapPin, Trash2 } from '@/ui/icons'
import { ScreenHeader } from '@/ui/ScreenHeader'
import { Text } from '@/ui/Text'

/** Saved delivery addresses: added from the checkout, removed here. */
export default function AddressesScreen() {
  const styles = useStyles()
  const colors = useColors()
  const { t } = useTranslation()
  const { session } = useSession()
  const { addresses, remove } = useAddresses()

  if (!session) return <Redirect href="/connexion" />

  const onDelete = (id: string, label: string) => {
    Alert.alert(t('mobile.addresses.delete_title', { label }), undefined, [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('mobile.addresses.delete'), style: 'destructive', onPress: () => remove.mutate(id, { onError: toastActionFailed }) },
    ])
  }

  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.screen}>
      <ScreenHeader title={t('mobile.addresses.title')} />
      {addresses.isPending ? (
        <ActivityIndicator color={colors.accent} style={styles.loading} />
      ) : (
        <FlatList
          data={addresses.data ?? []}
          keyExtractor={a => a.id}
          contentContainerStyle={styles.content}
          ItemSeparatorComponent={() => <View style={styles.divider} />}
          renderItem={({ item }) => (
            <View style={styles.row}>
              <View style={styles.badge}><Icon icon={MapPin} size="md" color="accent" /></View>
              <View style={styles.flex}>
                <Text variant="bodyStrong">{item.label}</Text>
                <Text variant="meta" color="inkMuted" numberOfLines={2}>{item.address}</Text>
              </View>
              <Pressable
                onPress={() => onDelete(item.id, item.label)}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel={t('mobile.addresses.delete_a11y', { label: item.label })}
              >
                <Icon icon={Trash2} size="md" color="inkMuted" />
              </Pressable>
            </View>
          )}
          ListEmptyComponent={
            <View style={styles.empty}>
              <View style={styles.bigBadge}><Icon icon={MapPin} size="lg" color="inkSecondary" /></View>
              <Text variant="title" align="center">{t('mobile.addresses.empty_title')}</Text>
              <Text variant="body" color="inkMuted" align="center">{t('mobile.addresses.empty_body')}</Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  )
}

const useStyles = makeStyles(colors => ({
  screen: { flex: 1, backgroundColor: colors.background },
  loading: { marginTop: space[10] },
  content: { paddingHorizontal: layout.gutter, paddingTop: space[3], paddingBottom: space[10] },
  row: { flexDirection: 'row', alignItems: 'center', gap: space[4], paddingVertical: space[4] },
  flex: { flex: 1 },
  divider: { height: 1, backgroundColor: colors.line },
  badge: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  empty: { alignItems: 'center', gap: space[3], paddingHorizontal: space[8], paddingTop: space[10] },
  bigBadge: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
}))
