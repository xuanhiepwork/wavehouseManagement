import { AuthGate } from '../../auth/AuthGate';
import { useLocalSearchParams } from 'expo-router';
import { RecipeDetailScreen } from '../../recipes/RecipeScreens';

export default function RecipeDetailRoute() {
  const { id } = useLocalSearchParams();
  return <AuthGate route="/recipes/[id]"><RecipeDetailScreen id={id} /></AuthGate>;
}
