import { useEffect } from "react";
import { AccessibilityInfo, Animated, Platform, View, useAnimatedValue, type DimensionValue } from "react-native";

function Block({ height = 16, width = "100%" }: { height?: number; width?: DimensionValue }) {
  return <View style={{ height, width, borderRadius: 8, backgroundColor: "#DDE5DF" }} />;
}

export function LoadingSkeleton({ variant = "list", rows = 3, label = "Memuat data..." }: {
  variant?: "page" | "dashboard" | "calendar" | "list" | "detail";
  rows?: number;
  label?: string;
}) {
  const opacity = useAnimatedValue(1);
  useEffect(() => {
    let active = true;
    const animation = Animated.loop(Animated.sequence([
      Animated.timing(opacity, { toValue: 0.45, duration: 700, useNativeDriver: Platform.OS !== "web", isInteraction: false }),
      Animated.timing(opacity, { toValue: 1, duration: 700, useNativeDriver: Platform.OS !== "web", isInteraction: false }),
    ]));
    function update(reduced: boolean) { animation.stop(); animation.reset(); opacity.setValue(1); if (!reduced) animation.start(); }
    void AccessibilityInfo.isReduceMotionEnabled().then(reduced => { if (active) update(reduced); }).catch(() => {});
    const listener = AccessibilityInfo.addEventListener("reduceMotionChanged", update);
    return () => { active = false; listener.remove(); animation.stop(); };
  }, [opacity]);
  return <Animated.View accessible accessibilityRole="progressbar" accessibilityLabel={label} accessibilityState={{ busy: true }} style={{ opacity, gap: 18, width: "100%" }}>
    <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={{ gap: 18 }}>
      {variant !== "list" && <View style={{ gap: 10 }}><Block width="60%" height={27} /><Block width="80%" height={13} /></View>}
      {(variant === "page" || variant === "dashboard") && <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>{[0, 1, 2, 3].map(index => <View key={index} style={{ width: "47%", padding: 18, borderWidth: 1, borderColor: "#E8EDE9", borderRadius: 12, gap: 12 }}><Block width={35} height={35} /><Block width="50%" height={25} /><Block height={12} /></View>)}</View>}
      {variant === "calendar" ? <View style={{ flexDirection: "row", flexWrap: "wrap" }}>{Array.from({ length: 35 }, (_, index) => <View key={index} style={{ width: "14.2857%", padding: 4 }}><Block height={32} /></View>)}</View> : variant === "detail" ? <View style={{ gap: 15, paddingVertical: 15 }}>{["100%", "95%", "100%", "85%", "60%"].map((width, index) => <Block key={index} width={width as DimensionValue} />)}</View> : Array.from({ length: rows }, (_, index) => <View key={index} style={{ borderWidth: 1, borderColor: "#E8EDE9", padding: 18, borderRadius: 12, gap: 12 }}><Block width="65%" height={20} /><Block /><Block width="40%" height={12} /></View>)}
    </View>
  </Animated.View>;
}
