import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView, ActivityIndicator, RefreshControl, Image,
} from 'react-native'
import React, { useCallback, useRef, useState } from 'react'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router'
import { useAuth } from '@clerk/clerk-expo'
import { Feather, FontAwesome, MaterialIcons } from '@expo/vector-icons'

const API_URL = process.env.EXPO_PUBLIC_API_URL
const REQUEST_TIMEOUT_MS = 10000

type Review = {
  _id: string
  rating: number
  title: string
  description?: string
  createdAt: string
  userId?: { _id: string; name?: string; imageUrl?: string } | null
}

type ReviewType = 'restaurant' | 'dish' | 'mine'

// initial = mostra o carregando | refresh = puxou a tela | silent = atualiza sem piscar
type LoadMode = 'initial' | 'refresh' | 'silent'

type SearchParams = {
  id?: string | string[]
  type?: ReviewType | ReviewType[]
}

type StarsProps = {
  rating: number
}

const first = <T,>(value?: T | T[]) => (Array.isArray(value) ? value[0] : value)

const Stars = ({ rating }: StarsProps) => {
  return (
    <View style={styles.stars}>
      {Array.from({ length: 5 }).map((_, index) => (
        <FontAwesome
          key={index}
          name={index < Math.round(rating) ? 'star' : 'star-o'}
          size={13}
          color="#FB6D3A"
        />
      ))}
    </View>
  )
}

const formatDate = (value: string) =>
  new Date(value).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })

const Reviews = () => {
  const router = useRouter()
  const params = useLocalSearchParams<SearchParams>()
  const id = first(params.id)
  const type: ReviewType = first(params.type) ?? 'restaurant'

  const { getToken } = useAuth()
  const getTokenRef = useRef(getToken)
  getTokenRef.current = getToken

  const [reviews, setReviews] = useState<Review[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const loadReviews = useCallback(
    async (mode: LoadMode = 'initial') => {
      if (!API_URL) {
        setError('EXPO_PUBLIC_API_URL is not set.')
        setLoading(false)
        return
      }

      if (type !== 'mine' && !id) {
        setError('Missing restaurant or dish identifier.')
        setLoading(false)
        return
      }

      const controller = new AbortController()
      const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)

      if (mode === 'refresh') setRefreshing(true)
      if (mode === 'initial') {
        setLoading(true)
        setError(null)
      }

      try {
        const url =
          type === 'mine'
            ? `${API_URL}/api/reviews/mine`
            : `${API_URL}/api/reviews/${type}/${id}`

        const headers: Record<string, string> = {}
        if (type === 'mine') {
          const token = await getTokenRef.current()
          if (token) headers.Authorization = `Bearer ${token}`
        }

        const response = await fetch(url, { headers, signal: controller.signal })
        if (!response.ok) throw new Error('Request failed')
        const data: Review[] = await response.json()
        setReviews(data)
        setError(null)
      } catch (err) {
        // Se falhar em segundo plano, mantém o que já está na tela
        if (mode === 'silent') return
        const timedOut = err instanceof Error && err.name === 'AbortError'
        setError(timedOut ? 'The request timed out. Please try again.' : 'Unable to load reviews.')
      } finally {
        clearTimeout(timeout)
        setLoading(false)
        setRefreshing(false)
      }
    },
    [id, type]
  )

  // Busca de novo sempre que a tela volta a aparecer (pega a foto nova)
  const lastLoaderRef = useRef<typeof loadReviews | null>(null)

  useFocusEffect(
    useCallback(() => {
      const alreadyLoaded = lastLoaderRef.current === loadReviews
      lastLoaderRef.current = loadReviews
      loadReviews(alreadyLoaded ? 'silent' : 'initial')
    }, [loadReviews])
  )

  const renderContent = () => {
    if (loading) {
      return <ActivityIndicator style={styles.feedback} size="large" color="#FB6D3A" />
    }

    if (error) {
      return (
        <View style={styles.feedback}>
          <Text style={styles.feedbackText}>{error}</Text>
          <TouchableOpacity style={styles.retryButton} onPress={() => loadReviews()}>
            <Text style={styles.retryText}>Try again</Text>
          </TouchableOpacity>
        </View>
      )
    }

    if (reviews.length === 0) {
      return (
        <View style={styles.feedback}>
          <Text style={styles.feedbackText}>No reviews yet.</Text>
        </View>
      )
    }

    return reviews.map((item) => {
      const authorName = item.userId?.name ?? 'Anonymous'
      const photo = item.userId?.imageUrl

      return (
        <View key={item._id} style={styles.reviewRow}>
          {photo ? (
            <Image source={{ uri: photo }} style={styles.profileImg} />
          ) : (
            <View style={styles.profileImg}>
              <Text style={styles.profileInitial}>{authorName.charAt(0).toUpperCase()}</Text>
            </View>
          )}
          <View style={styles.reviewBox}>
            <View style={styles.reviewHeader}>
              <Text style={styles.date}>{formatDate(item.createdAt)}</Text>
              <TouchableOpacity>
                <Feather name="more-horizontal" size={24} color="#9C9BA6" />
              </TouchableOpacity>
            </View>
            <Text style={styles.author}>{authorName}</Text>
            <Text style={styles.reviewTitle}>{item.title}</Text>
            <Stars rating={item.rating} />
            {!!item.description && <Text style={styles.comment}>{item.description}</Text>}
          </View>
        </View>
      )
    })
  }

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadReviews('refresh')}
            tintColor="#FB6D3A"
          />
        }
      >
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.goBackTouchableOpacity}
            onPress={() => router.back()}
          >
            <MaterialIcons name="keyboard-arrow-left" size={28} color="#181C2E" />
          </TouchableOpacity>
          <Text style={styles.title}>Reviews</Text>
        </View>

        {renderContent()}
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  content: {
    paddingHorizontal: 24,
    paddingBottom: 24,
    flexGrow: 1,
  },
  header: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'center',
  },
  title: {
    color: '#181C2E',
    fontFamily: 'Sen_400Regular',
    fontSize: 17,
  },
  goBackTouchableOpacity: {
    backgroundColor: '#ECF0F4',
    height: 45,
    width: 45,
    borderRadius: 100,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reviewRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 20,
  },
  profileImg: {
    backgroundColor: '#98A8B8',
    width: 50,
    height: 50,
    borderRadius: 100,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileInitial: {
    color: '#fff',
    fontFamily: 'Sen_700Bold',
    fontSize: 18,
  },
  reviewHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  date: {
    fontFamily: 'Sen_400Regular',
    color: '#9C9BA6',
    fontSize: 12,
  },
  author: {
    color: '#181C2E',
    fontFamily: 'Sen_700Bold',
    fontSize: 13,
    marginTop: 2,
  },
  reviewTitle: {
    color: '#32343E',
    fontFamily: 'Sen_700Bold',
    fontSize: 14,
  },
  stars: {
    flexDirection: 'row',
    gap: 2,
    marginVertical: 4,
  },
  comment: {
    color: '#747783',
    fontFamily: 'Sen_400Regular',
    fontSize: 12,
  },
  reviewBox: {
    flex: 1,
    backgroundColor: '#F6F8FA',
    borderRadius: 20,
    padding: 16,
  },
  feedback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 80,
  },
  feedbackText: {
    color: '#747783',
    fontFamily: 'Sen_400Regular',
    fontSize: 14,
    textAlign: 'center',
  },
  retryButton: {
    marginTop: 16,
    backgroundColor: '#FB6D3A',
    borderRadius: 12,
    paddingHorizontal: 24,
    paddingVertical: 10,
  },
  retryText: {
    color: '#fff',
    fontFamily: 'Sen_700Bold',
    fontSize: 14,
  },
})

export default Reviews