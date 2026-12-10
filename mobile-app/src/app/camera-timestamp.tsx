import { useSyncExternalStore } from 'react';
import { Text } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { AuthGate } from '../auth/AuthGate.tsx';
import { getAuthSnapshot, subscribeAuth } from '../auth/session.ts';
import { evidenceKindsFor } from '../navigation/role-policy.ts';
import { parseEvidenceTarget, type EvidenceKind } from '../field/evidence.store';
import { TimestampCameraScreen } from '../field/timestamp/TimestampCameraScreen';

export default function TimestampCameraRoute() {
  const {user}=useSyncExternalStore(subscribeAuth,getAuthSnapshot,getAuthSnapshot);
  const {targetType,targetId,kind}=useLocalSearchParams();
  const target=parseEvidenceTarget(targetType,targetId);
  const validKinds=evidenceKindsFor(user,target.type);
  if (!user) return <AuthGate route="/camera-timestamp"><></></AuthGate>;
  if (!validKinds.length) return <AuthGate route="/camera-timestamp"><Text accessibilityRole="alert" style={{padding:20}}>Bạn không có quyền sử dụng minh chứng cho loại phiếu này.</Text></AuthGate>;
  const chosenKind=typeof kind==='string'&&validKinds.includes(kind as EvidenceKind)?kind as EvidenceKind:validKinds[0];
  return <TimestampCameraScreen target={target} kind={chosenKind}/>;
}
