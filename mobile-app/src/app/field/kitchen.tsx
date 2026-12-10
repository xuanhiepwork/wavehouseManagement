import { AuthGate } from '../../auth/AuthGate.tsx';
import { KitchenScreen } from '../../field/KitchenScreen.tsx';
export default function Route(){return <AuthGate route="/field/kitchen"><KitchenScreen/></AuthGate>;}
