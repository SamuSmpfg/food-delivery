import { View, Text, StyleSheet, TouchableOpacity, Alert } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import React from 'react'
import { useRouter } from 'expo-router'
import { Order } from '../../hooks/useOrders'
import { useCart } from '../context/CartContext'

type OrderCardProps = {
  order: Order
  onTrack?: () => void
  onCancel?: () => void
  onPress?: () => void
  onReorder?: () => void
}

const OrderCard = ({ order, onTrack, onCancel, onPress, onReorder }: OrderCardProps) => {
  const router = useRouter()
  const { clear, addItem } = useCart()
  const isOngoing = order.status !== 'delivered' && order.status !== 'cancelled'
  const date = new Date(order.createdAt)
  const dateLabel = date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }).toUpperCase()
  const timeLabel = date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
  const itemsLabel = `${String(order.itemsCount).padStart(2, '0')} Items`

  const handleCancelPress = () => {
    Alert.alert(
      'Cancel order',
      'Are you sure you want to cancel this order?',
      [
        { text: 'Keep order', style: 'cancel' },
        {
          text: 'Yes, cancel',
          style: 'destructive',
          onPress: () => onCancel?.(),
        },
      ],
      { cancelable: true }
    )
  }

  const handleReorderPress = () => {
    if (onReorder) {
      onReorder()
      return
    }
    clear()
    order.items.forEach((item) => {
      addItem({
        id: item.dishId,
        restaurantId: order.restaurantId,
        name: item.name,
        restaurant: order.restaurantName,
        price: item.unitPrice ?? 0,
        size: item.size,
        quantity: item.quantity,
        deliveryTime: order.estimatedMinutes,
        deliveryFee: order.deliveryFee,
      })
    })
    router.navigate('/(tabs)/Cart')
  }

  return (
    <SafeAreaView style={styles.orderContainer} edges={['left', 'right']}>
      <TouchableOpacity activeOpacity={0.7} disabled={!onPress} onPress={onPress}>
        <View style={styles.orderStatus}>
          <Text style={styles.orderLabel}>Food</Text>
          {!isOngoing && (
            order.status === 'delivered' ? (
              <Text style={styles.orderStatusTextCompleted}>Completed</Text>
            ) : (
              <Text style={styles.orderStatusTextCancelled}>Canceled</Text>
            )
          )}
        </View>

        <View style={styles.lineSeparator}/>

        <View style={styles.foodDetailContainer}>
          <View style={styles.foodImg}/>
          <View style={styles.restaurantDetail}>
            <View style={styles.restaurantAndId}>
              <Text style={[styles.restaurantAndPrice, styles.restaurantName]} numberOfLines={1}>{order.restaurantName}</Text>
              <Text style={styles.id}>#{order._id.slice(-6).toUpperCase()}</Text>
            </View>
            <View style={styles.priceAndFood}>
              <Text style={styles.restaurantAndPrice}>${order.total.toFixed(2)}</Text>
              <View style={styles.lineDivisor}/>
              <Text style={styles.order} numberOfLines={1}>
                {isOngoing ? itemsLabel : `${dateLabel}, ${timeLabel}  •  ${itemsLabel}`}
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.TouchableOpacityContainer}>
          {isOngoing ? (
            <>
              <TouchableOpacity style={styles.filledButton} onPress={onTrack}>
                <Text style={styles.filledButtonText}>Track Order</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.outlineButton} onPress={handleCancelPress}>
                <Text style={styles.outlineButtonText}>Cancel</Text>
              </TouchableOpacity>
            </>
          ) : (
            <>
              <TouchableOpacity
                style={styles.outlineButton}
                onPress={() =>
                  router.navigate({
                    pathname: '/(tabs)/WriteReview',
                    params: { orderId: order._id },
                  })
                }
              >
                <Text style={styles.outlineButtonText}>Rate</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.filledButton} onPress={handleReorderPress}>
                <Text style={styles.filledButtonText}>Re-Order</Text>
              </TouchableOpacity>
            </>
          )}
        </View>
      </TouchableOpacity>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  orderContainer: {
    marginVertical: 12
  },
  orderStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 28
  },
  orderLabel: {
    fontFamily: 'Sen_400Regular',
    fontSize: 14,
    color: '#181C2E'
  },
  orderStatusTextCompleted: {
    color: '#059C6A',
    fontFamily: 'Sen_700Bold',
    fontSize: 14
  },
  orderStatusTextCancelled: {
    color: '#FF0000',
    fontFamily: 'Sen_700Bold',
    fontSize: 14
  },
  lineSeparator: {
    backgroundColor: '#EEF2F6',
    height: 1,
    marginVertical: 16
  },
  foodDetailContainer: {
    flexDirection: 'row',
    alignItems: 'center'
  },
  foodImg: {
    width: 60,
    height: 60,
    borderRadius: 8,
    backgroundColor: '#98A8B8',
  },
  restaurantDetail: {
    flex: 1,
    marginLeft: 14
  },
  restaurantAndId: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8
  },
  restaurantName: {
    flex: 1
  },
  restaurantAndPrice: {
    fontFamily: 'Sen_700Bold',
    fontSize: 14,
    color: '#181C2E'
  },
  id: {
    fontFamily: 'Sen_400Regular',
    fontSize: 14,
    color: '#6B6E82',
    textDecorationLine: 'underline'
  },
  priceAndFood: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10,
    gap: 14
  },
  lineDivisor: {
    height: 16,
    width: 1,
    backgroundColor: '#CACCDA'
  },
  order: {
    flexShrink: 1,
    fontFamily: 'Sen_400Regular',
    fontSize: 12,
    color: '#6B6E82',
  },
  TouchableOpacityContainer: {
    flexDirection: 'row',
    marginTop: 24,
    gap: 48
  },
  filledButton: {
    flex: 1,
    height: 38,
    borderRadius: 8,
    backgroundColor: '#FF7622',
    alignItems: 'center',
    justifyContent: 'center'
  },
  filledButtonText: {
    color: '#fff',
    fontFamily: 'Sen_700Bold',
    fontSize: 12
  },
  outlineButton: {
    flex: 1,
    height: 38,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FF7622',
    alignItems: 'center',
    justifyContent: 'center'
  },
  outlineButtonText: {
    color: '#FF7622',
    fontFamily: 'Sen_700Bold',
    fontSize: 12
  }
})
export default OrderCard