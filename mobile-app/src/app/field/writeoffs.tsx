import { AuthGate } from '../../auth/AuthGate.tsx';
import { WriteOffScreen } from '../../field/ApprovalScreen.tsx';
export default function Route(){return <AuthGate route="/field/writeoffs"><WriteOffScreen/></AuthGate>;}
