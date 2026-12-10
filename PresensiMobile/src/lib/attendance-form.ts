import { File } from "expo-file-system";
import { fetch } from "expo/fetch";
import { Platform } from "react-native";
import type { AttendanceEvidence } from "@/constants/attendance";

export async function createAttendanceForm(evidence: AttendanceEvidence): Promise<FormData> {
  let photo: Blob;
  try {
    if (Platform.OS === "web") {
      const response = await fetch(evidence.uri);
      if (!response.ok) throw new Error("Selfie unavailable");
      photo = await response.blob();
    } else {
      // expo/fetch accepts File/Blob, not React Native's { uri, name, type } descriptor.
      const file = new File(evidence.uri);
      if (!file.exists) throw new Error("Selfie unavailable");
      photo = file;
    }
    if (!photo.size) throw new Error("Empty selfie");
  } catch {
    throw new Error("File selfie tidak dapat dibaca. Ambil ulang GPS dan selfie, lalu coba lagi.");
  }
  if (photo.size > 5 * 1024 * 1024) {
    throw new Error("Ukuran selfie melebihi 5 MB. Ambil ulang GPS dan selfie.");
  }

  const form = new FormData();
  form.append("work_mode", evidence.workMode ?? "wfo");
  form.append("latitude", String(evidence.latitude));
  form.append("longitude", String(evidence.longitude));
  form.append("accuracy", String(evidence.accuracy));
  form.append("captured_at", evidence.capturedAt);
  form.append("mocked", evidence.mocked ? "1" : "0");
  form.append("selfie", photo, "selfie.jpg");
  return form;
}
