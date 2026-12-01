import { View, Text, FlatList, TouchableOpacity, Dimensions, Image, Animated } from 'react-native'
import React, { useState, useRef } from 'react'
import { SafeAreaView } from "react-native-safe-area-context";
import { StyleSheet } from "react-native";
import { useRouter } from 'expo-router';

const { width } = Dimensions.get("window");

const slides = [
  {
    key: "1",
    title: "All your favorites",
    description: "Get all your loved foods in one once place, you just place the orer we do the rest",
    image: require('../../assets/images/choosing-food.png')
  },
  {
    key: "2",
    title: "Order from choosen chef",
    description: "Get all your loved foods in one once place, you just place the orer we do the rest",
    image: require('../../assets/images/chef.png')
  },
  {
    key: "3",
    title: "Free delivery offers",
    description: "Get all your loved foods in one once place, you just place the orer we do the rest",
    image: require('../../assets/images/motoboy.png')
  },
];

const INACTIVE = "#FFE1CE";
const ACTIVE = "#FF7622";

type DotProps = {
  index: number;
  scrollX: Animated.Value;
};

const Dot = ({ index, scrollX }: DotProps) => {
  const inputRange = [(index - 1) * width, index * width, (index + 1) * width];

  const dotWidth = scrollX.interpolate({
    inputRange,
    outputRange: [8, 20, 8],
    extrapolate: "clamp",
  });

  const backgroundColor = scrollX.interpolate({
    inputRange,
    outputRange: [INACTIVE, ACTIVE, INACTIVE],
    extrapolate: "clamp",
  });

  return (
    <Animated.View
      style={[styles.dot, { width: dotWidth, backgroundColor }]}
    />
  );
};

const onBoarding = () => {
  const [activeIndex, setActiveIndex] = useState(0);
  const flatListRef = useRef<FlatList>(null);
  const scrollX = useRef(new Animated.Value(0)).current;

  const router = useRouter();

  const isLastSlide = activeIndex === slides.length - 1;

  const handleScroll = Animated.event(
    [{ nativeEvent: { contentOffset: { x: scrollX } } }],
    {
      useNativeDriver: false,
      listener: (event: any) => {
        const index = Math.round(event.nativeEvent.contentOffset.x / width);
        setActiveIndex(index);
      },
    }
  );

  const handleNext = () => {
    if (isLastSlide) {
      return router.navigate('/(auth)/SignIn');
    }
    flatListRef.current?.scrollToIndex({ index: activeIndex + 1 });
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#FFFFFF" }}>
      <Animated.FlatList
        ref={flatListRef}
        data={slides}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onScroll={handleScroll}
        scrollEventThrottle={16}
        keyExtractor={(item) => item.key}
        renderItem={({ item }) => (
          <View style={[styles.container, { width }]}>
            <Image source={item.image} style={styles.image} resizeMode="contain" />
            <Text style={styles.headerSlide}>{item.title}</Text>
            <Text style={styles.paragraphSlide}>{item.description}</Text>
          </View>
        )}
      />

      <View style={styles.dotsContainer}>
        {slides.map((_, index) => (
          <Dot key={index} index={index} scrollX={scrollX} />
        ))}
      </View>

      <View style={styles.buttonContainer}>
        <TouchableOpacity style={styles.nextButton} onPress={handleNext}>
          <Text style={styles.nextButtonText}>{isLastSlide ? "GET STARTED" : "NEXT"}</Text>
        </TouchableOpacity>
        {!isLastSlide && (
          <TouchableOpacity onPress={() => router.navigate('/(auth)/SignIn')}>
            <Text style={styles.skipText}>Skip</Text>
          </TouchableOpacity>
        )}
      </View>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
    container: {
        alignItems: "center"
    },
    image: {
        width: width * 0.9,
        height: width * 0.9,
        marginTop: 40
    },
    headerSlide: {
        fontSize: 18,
        fontFamily: "Sen_800ExtraBold",
        color: "#32343E",
        marginTop: 48,
        marginBottom: 16
    },
    paragraphSlide: {
        fontSize: 16,
        fontFamily: "Sen_400Regular",
        color: "#646982",
        textAlign: 'center',
        marginHorizontal: 25
    },
    dotsContainer: {
        flexDirection: "row",
        justifyContent: "center",
        alignItems: "center"
    },
    dot: {
        height: 8,
        borderRadius: 4,
        marginHorizontal: 4
    },
    buttonContainer: {
        alignItems: "center",
        marginTop: 60,
        marginHorizontal: 25
    },
    nextButton: {
        width: 327,
        height: 62,
        backgroundColor: "#FF7622",
        paddingVertical: 16,
        paddingTop: 22,
        borderRadius: 12,
        alignItems: "center",
    },
    nextButtonText: {
        fontFamily: "Sen_700Bold",
        color: "#FFFFFF",
        fontSize: 12,
    },
    skipText: {
        fontFamily: "Sen_400Regular",
        color: "#646982",
        fontSize: 14,
        marginTop: 16
    }
})

export default onBoarding