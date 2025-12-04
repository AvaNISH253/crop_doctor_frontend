// mobile/App.js
import React, { useState } from "react";
import {
  View,
  Text,
  Image,
  ActivityIndicator,
  StyleSheet,
  Alert,
  ScrollView,
  TouchableOpacity,
  StatusBar,
  Linking,
} from "react-native";
import * as ImagePicker from "expo-image-picker";

export default function App() {
  const [imageUri, setImageUri] = useState(null);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [showFullDescription, setShowFullDescription] = useState(false);

  // <<--- SET THIS to your laptop IP + port where FastAPI runs --->
  // Example: "http://192.168.1.10:8000/diagnose"
  const BACKEND_URL = "http://10.95.239.98:8000/diagnose";

  const pickImageFromGallery = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      Alert.alert("Permission needed", "Please allow gallery access.");
      return;
    }

    const res = await ImagePicker.launchImageLibraryAsync({
      quality: 0.6,
      allowsEditing: false,
    });
    if (res.canceled) return;
    const asset = res.assets && res.assets[0];
    if (!asset || !asset.uri) return Alert.alert("Error", "Could not get image.");
    setImageUri(asset.uri);
    setResult(null);
  };

  const takePhotoWithCamera = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== "granted") {
      Alert.alert("Permission needed", "Please allow camera access.");
      return;
    }

    const res = await ImagePicker.launchCameraAsync({
      quality: 0.6,
      allowsEditing: false,
    });
    if (res.canceled) return;
    const asset = res.assets && res.assets[0];
    if (!asset || !asset.uri) return Alert.alert("Error", "Could not get camera image.");
    setImageUri(asset.uri);
    setResult(null);
  };

  const uploadImage = async () => {
    if (!imageUri) {
      Alert.alert("Select image first", "Please pick or take a photo.");
      return;
    }

    setLoading(true);
    setResult(null);

    try {
      const fileName = imageUri.split("/").pop() || "leaf.jpg";
      const formData = new FormData();
      formData.append("image", {
        uri: imageUri,
        name: fileName,
        type: "image/jpeg",
      });

      // Do not set Content-Type header; let fetch handle it
      const response = await fetch(BACKEND_URL, {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        const text = await response.text();
        console.log("Server error text:", text);
        throw new Error("Server returned " + response.status);
      }

      const data = await response.json();
      // Normalize response shape so UI can read consistent fields
      const normalized = normalizeResponse(data);
      setResult(normalized);
    } catch (err) {
      console.log("Upload error:", err);
      Alert.alert("Upload failed", String(err));
    } finally {
      setLoading(false);
    }
  };

  // normalize different backend responses to a standard object
  const normalizeResponse = (data) => {
    // If old response: { disease, confidence, treatment }
    if (data.disease && (data.treatment || data.confidence)) {
      return {
        disease: data.disease || "",
        confidence: typeof data.confidence === "number" ? data.confidence : null,
        description: data.description || data.treatment || "",
        possible_steps: data.possible_steps || "",
        image_url: data.image_url || "",
        supplement_name: data.supplement_name || "",
        supplement_image: data.supplement_image || "",
        buy_link: data.buy_link || "",
        index: data.index ?? null,
      };
    }

    // If detailed response from FastAPI mapping
    return {
      disease: data.disease || data.disease_name || "",
      confidence: data.confidence ?? data.confidence_score ?? null,
      description: data.description || "",
      possible_steps: data.possible_steps || data['Possible Steps'] || "",
      image_url: data.image_url || "",
      supplement_name: data.supplement_name || data['supplement name'] || "",
      supplement_image: data.supplement_image || data['supplement image'] || "",
      buy_link: data.buy_link || data['buy link'] || "",
      index: data.index ?? null,
    };
  };

  const openBuyLink = async (url) => {
    if (!url) return Alert.alert("No link", "No purchase link available.");
    const supported = await Linking.canOpenURL(url);
    if (supported) Linking.openURL(url);
    else Alert.alert("Cannot open link", url);
  };

  const renderDescription = (text) => {
    if (!text) return <Text style={styles.cardText}>—</Text>;
    if (text.length <= 200 || showFullDescription) {
      return (
        <>
          <Text style={styles.cardText}>{text}</Text>
          {text.length > 200 && (
            <TouchableOpacity onPress={() => setShowFullDescription(!showFullDescription)}>
              <Text style={styles.readMore}>{showFullDescription ? "Read less" : "Read more"}</Text>
            </TouchableOpacity>
          )}
        </>
      );
    }
    return (
      <>
        <Text style={styles.cardText}>{text.slice(0, 200)}...</Text>
        <TouchableOpacity onPress={() => setShowFullDescription(true)}>
          <Text style={styles.readMore}>Read more</Text>
        </TouchableOpacity>
      </>
    );
  };

  return (
    <>
      <StatusBar barStyle="light-content" backgroundColor="#1B5E20" />
      <View style={styles.header}>
        <Text style={styles.headerTitle}>🌿 Crop Doctor</Text>
        <Text style={styles.headerSubtitle}>Smart crop disease helper</Text>
      </View>

      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.card}>
          <Text style={styles.cardTitle}>How to use</Text>
          <Text style={styles.cardText}>1. Click a clear photo of the leaf.</Text>
          <Text style={styles.cardText}>2. Upload it for diagnosis.</Text>
          <Text style={styles.cardText}>3. Read disease details and treatment.</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Select Leaf Image</Text>

          <View style={styles.buttonRow}>
            <TouchableOpacity style={styles.button} onPress={pickImageFromGallery} activeOpacity={0.8}>
              <Text style={styles.buttonText}>📁 Gallery</Text>
            </TouchableOpacity>

            <TouchableOpacity style={[styles.button, styles.buttonSecondary]} onPress={takePhotoWithCamera} activeOpacity={0.8}>
              <Text style={[styles.buttonText, styles.buttonTextSecondary]}>📷 Camera</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.imageWrapper}>
            {imageUri ? (
              <Image source={{ uri: imageUri }} style={styles.image} />
            ) : (
              <Text style={styles.placeholderText}>No image selected yet</Text>
            )}
          </View>

          <TouchableOpacity style={styles.uploadButton} onPress={uploadImage} activeOpacity={0.8} disabled={loading}>
            <Text style={styles.uploadButtonText}>{loading ? "Analyzing..." : "🔍 Upload & Diagnose"}</Text>
          </TouchableOpacity>

          {loading && <ActivityIndicator style={{ marginTop: 8 }} size="large" />}
        </View>

        {result && (
          <View style={[styles.card, styles.resultCard]}>
            <Text style={styles.cardTitle}>Diagnosis Result</Text>

            <Text style={styles.resultLabel}>Disease</Text>
            <Text style={styles.resultValue}>{result.disease || "Unknown"}</Text>

            {result.confidence !== null && result.confidence !== undefined && (
              <>
                <Text style={styles.resultLabel}>Confidence</Text>
                <Text style={styles.resultValue}>
                  {typeof result.confidence === "number"
                    ? (result.confidence * 100).toFixed(1) + "%"
                    : String(result.confidence)}
                </Text>
              </>
            )}

            <Text style={styles.resultLabel}>About</Text>
            {renderDescription(result.description)}

            <Text style={styles.resultLabel}>Possible Steps</Text>
            {renderDescription(result.possible_steps)}

            {result.supplement_name ? (
              <>
                <Text style={styles.resultLabel}>Suggested Supplement</Text>
                <Text style={styles.cardText}>{result.supplement_name}</Text>
                {result.supplement_image ? (
                  <Image source={{ uri: result.supplement_image }} style={styles.suppImage} />
                ) : null}
                {result.buy_link ? (
                  <TouchableOpacity style={styles.buyBtn} onPress={() => openBuyLink(result.buy_link)}>
                    <Text style={styles.buyBtnText}>Buy / Learn More</Text>
                  </TouchableOpacity>
                ) : null}
              </>
            ) : null}
          </View>
        )}

        <View style={{ height: 30 }} />
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  header: {
    backgroundColor: "#1B5E20",
    paddingTop: 40,
    paddingBottom: 16,
    paddingHorizontal: 20,
    elevation: 3,
  },
  headerTitle: {
    color: "#fff",
    fontSize: 22,
    fontWeight: "bold",
  },
  headerSubtitle: {
    color: "#C8E6C9",
    fontSize: 13,
    marginTop: 4,
  },
  container: {
    padding: 16,
    backgroundColor: "#F1F8E9",
  },
  card: {
    backgroundColor: "#ffffff",
    borderRadius: 12,
    padding: 16,
    marginBottom: 14,
    elevation: 2,
  },
  resultCard: {
    borderLeftWidth: 4,
    borderLeftColor: "#2E7D32",
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: "600",
    marginBottom: 8,
    color: "#1B5E20",
  },
  cardText: {
    fontSize: 14,
    color: "#424242",
    marginBottom: 6,
  },
  buttonRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginVertical: 8,
  },
  button: {
    flex: 1,
    backgroundColor: "#2E7D32",
    paddingVertical: 10,
    marginHorizontal: 4,
    borderRadius: 25,
    alignItems: "center",
  },
  buttonSecondary: {
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#2E7D32",
  },
  buttonText: {
    color: "#ffffff",
    fontWeight: "600",
    fontSize: 14,
  },
  buttonTextSecondary: {
    color: "#2E7D32",
  },
  imageWrapper: {
    marginTop: 10,
    marginBottom: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#C5E1A5",
    minHeight: 180,
    justifyContent: "center",
    alignItems: "center",
    overflow: "hidden",
    backgroundColor: "#F9FFF3",
  },
  image: {
    width: "100%",
    height: 220,
    resizeMode: "cover",
  },
  uploadButton: {
    backgroundColor: "#2E7D32",
    paddingVertical: 12,
    marginTop: 8,
    borderRadius: 28,
    alignItems: "center",
  },
  uploadButtonText: {
    color: "#fff",
    fontWeight: "700",
    fontSize: 16,
  },
  placeholderText: {
    fontSize: 13,
    color: "#9E9E9E",
  },
  resultLabel: {
    marginTop: 10,
    fontSize: 13,
    fontWeight: "bold",
    color: "#33691E",
  },
  resultValue: {
    fontSize: 16,
    marginBottom: 4,
    color: "#212121",
  },
  suppImage: {
    width: "100%",
    height: 160,
    marginTop: 8,
    borderRadius: 8,
  },
  buyBtn: {
    marginTop: 10,
    backgroundColor: "#1E88E5",
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: "center",
  },
  buyBtnText: {
    color: "#fff",
    fontWeight: "600",
  },
  readMore: {
    color: "#1976D2",
    marginTop: 6,
    fontWeight: "600",
  },
});
