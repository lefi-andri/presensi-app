import { useCallback, useEffect, useRef, useState, type ComponentRef } from "react";
import { Keyboard, Platform, ScrollView, TextInput, type ScrollViewProps } from "react-native";

export function useKeyboardScroll() {
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const focusedInput = useRef<ReturnType<typeof TextInput.State.currentlyFocusedInput>>(undefined);
  const frame = useRef<number | null>(null);
  const [keyboardVisible, setKeyboardVisible] = useState(() => Platform.OS !== "web" && Keyboard.isVisible());

  const revealInput = useCallback(() => {
    if (Platform.OS === "web" || !Keyboard.isVisible()) return;
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    // Wait for the viewport to shrink before measuring the focused input.
    frame.current = requestAnimationFrame(() => {
      frame.current = null;
      const input = TextInput.State.currentlyFocusedInput();
      if (Keyboard.isVisible() && input && input === focusedInput.current) {
        scrollRef.current?.scrollResponderScrollNativeHandleToKeyboard(input, 24, true);
      }
    });
  }, []);

  useEffect(() => {
    if (Platform.OS === "web") return;
    const show = Keyboard.addListener("keyboardDidShow", () => { setKeyboardVisible(true); revealInput(); });
    const hide = Keyboard.addListener("keyboardDidHide", () => { setKeyboardVisible(false); });
    const change = Platform.OS === "ios" ? Keyboard.addListener("keyboardDidChangeFrame", revealInput) : null;
    return () => {
      show.remove(); hide.remove(); change?.remove();
      if (frame.current !== null) cancelAnimationFrame(frame.current);
    };
  }, [revealInput]);

  const scrollProps = {
    ref: scrollRef,
    keyboardShouldPersistTaps: "handled",
    keyboardDismissMode: Platform.OS === "ios" ? "interactive" : "on-drag",
    scrollsChildToFocus: true,
    onFocus: () => {
      if (Platform.OS === "web") return;
      focusedInput.current = TextInput.State.currentlyFocusedInput();
      revealInput();
    },
    onLayout: revealInput,
  } satisfies ScrollViewProps & { ref: typeof scrollRef };

  return { keyboardVisible, scrollProps };
}
