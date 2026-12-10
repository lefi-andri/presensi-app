import { SymbolView, type SymbolViewProps } from "expo-symbols";
import type { PropsWithChildren } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type TextProps,
  type ViewStyle,
  type StyleProp,
} from "react-native";
import { font, palette as c } from "@/constants/attendance";

const symbols = {
  home: ["house", "space_dashboard"],
  history: ["clock.arrow.circlepath", "history"],
  calendar: ["calendar", "calendar_month"],
  request: ["doc.text", "description"],
  profile: ["person.crop.circle", "account_circle"],
  bell: ["bell", "notifications"],
  arrow: ["arrow.up.right", "north_east"],
  right: ["chevron.right", "chevron_right"],
  down: ["chevron.down", "expand_more"],
  clock: ["clock", "schedule"],
  pin: ["mappin.and.ellipse", "location_on"],
  login: ["arrow.right.to.line", "login"],
  logout: ["arrow.left.to.line", "logout"],
  check: ["checkmark", "check"],
  checkCircle: ["checkmark.circle", "check_circle"],
  leaf: ["leaf", "eco"],
  medical: ["cross.case", "medical_services"],
  briefcase: ["briefcase", "business_center"],
  help: ["questionmark.circle", "help"],
  close: ["xmark", "close"],
  filter: ["line.3.horizontal.decrease", "filter_list"],
  download: ["arrow.down.to.line", "download"],
  sun: ["sun.max", "light_mode"],
  building: ["building.2", "apartment"],
  coffee: ["cup.and.saucer", "coffee"],
  people: ["person.2", "group"],
  mail: ["envelope", "mail"],
  shield: ["checkmark.shield", "verified_user"],
  plus: ["plus", "add"],
  megaphone: ["megaphone", "campaign"],
} as const;
export type IconName = keyof typeof symbols;
export function Icon({
  name,
  size = 22,
  color = c.muted,
}: {
  name: IconName;
  size?: number;
  color?: string;
}) {
  const [ios, material] = symbols[name];
  return (
    <SymbolView
      name={
        { ios, android: material, web: material } as SymbolViewProps["name"]
      }
      size={size}
      tintColor={color}
    />
  );
}
export function Txt({ style, ...props }: TextProps) {
  const size = StyleSheet.flatten(style)?.fontSize ?? 13;
  return (
    <Text
      {...props}
      style={[
        {
          fontFamily: font,
          fontSize: 13,
          color: c.ink,
          lineHeight: Math.round(size * 1.55),
        },
        style,
      ]}
    />
  );
}
export function Button({
  children,
  onPress,
  icon,
  secondary,
  disabled,
  style,
}: PropsWithChildren<{
  onPress: () => void;
  icon?: IconName;
  secondary?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}>) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        s.button,
        secondary && s.secondary,
        disabled && { opacity: 0.45 },
        pressed && { opacity: 0.8 },
        style,
      ]}
    >
      {icon && (
        <Icon name={icon} size={19} color={secondary ? c.green : c.white} />
      )}
      <Txt
        style={{
          color: secondary ? c.green : c.white,
          fontWeight: "700",
          fontSize: 12,
          flexShrink: 1,
          textAlign: "center",
        }}
      >
        {children}
      </Txt>
    </Pressable>
  );
}
export function Badge({
  children,
  amber = false,
}: PropsWithChildren<{ amber?: boolean }>) {
  return (
    <View style={[s.badge, { backgroundColor: amber ? c.amberLight : c.mint }]}>
      <View
        style={{
          width: 5,
          height: 5,
          borderRadius: 3,
          backgroundColor: amber ? c.amber : c.green,
        }}
      />
      <Txt
        style={{
          fontSize: 10,
          lineHeight: 17,
          fontWeight: "600",
          color: amber ? c.amber : c.green,
        }}
      >
        {children}
      </Txt>
    </View>
  );
}
export function Panel({
  children,
  style,
}: PropsWithChildren<{ style?: StyleProp<ViewStyle> }>) {
  return <View style={[s.panel, style]}>{children}</View>;
}
export function SectionTitle({
  children,
  action,
  onPress,
}: PropsWithChildren<{ action?: string; onPress?: () => void }>) {
  return (
    <View style={s.sectionTitle}>
      <Txt style={{ fontSize: 16, fontWeight: "700", letterSpacing: -0.4 }}>
        {children}
      </Txt>
      {action && (
        <Pressable
          accessibilityRole="button"
          onPress={onPress}
          hitSlop={10}
          style={s.row}
        >
          <Txt style={{ fontSize: 11, color: c.green, fontWeight: "700" }}>
            {action}
          </Txt>
          <Icon name="right" size={15} color={c.green} />
        </Pressable>
      )}
    </View>
  );
}
export function Dialog({
  visible,
  title,
  onClose,
  children,
}: PropsWithChildren<{
  visible: boolean;
  title: string;
  onClose: () => void;
}>) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={s.overlay}>
        <Pressable
          accessibilityLabel="Tutup dialog"
          onPress={onClose}
          style={StyleSheet.absoluteFill}
        />
        <View accessibilityViewIsModal style={s.dialog}>
          <View style={[s.sectionTitle, { marginBottom: 18 }]}>
            <Txt style={{ fontSize: 20, fontWeight: "700" }}>{title}</Txt>
            <Pressable
              accessibilityLabel="Tutup"
              accessibilityRole="button"
              onPress={onClose}
              hitSlop={12}
            >
              <Icon name="close" />
            </Pressable>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled">
            {children}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
export const s = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  panel: {
    backgroundColor: c.white,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: c.line,
    padding: 23,
  },
  button: {
    minHeight: 45,
    paddingHorizontal: 14,
    backgroundColor: c.green,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 9,
  },
  secondary: {
    backgroundColor: c.white,
    borderWidth: 1,
    borderColor: "#D9E5DB",
  },
  badge: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 6,
  },
  sectionTitle: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    marginBottom: 19,
  },
  overlay: {
    flex: 1,
    backgroundColor: "#17261D70",
    padding: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  dialog: {
    width: "100%",
    maxWidth: 470,
    maxHeight: "85%",
    backgroundColor: c.white,
    padding: 25,
    borderRadius: 20,
  },
  label: { fontSize: 11, color: c.muted },
  input: {
    fontFamily: font,
    color: c.ink,
    backgroundColor: "#FAFBFA",
    borderColor: "#DFE5E0",
    borderWidth: 1,
    borderRadius: 9,
    padding: 14,
    fontSize: 13,
    marginTop: 7,
    marginBottom: 18,
  },
});
