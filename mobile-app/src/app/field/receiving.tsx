import { FieldWorkflowChrome } from '../../field/FieldWorkflowChrome.tsx';
import { AuthGate } from '../../auth/AuthGate.tsx';
import { ReceivingScreen } from '../../field/ReceivingScreen.tsx';
export default function Route(){return <AuthGate route="/field/receiving"><FieldWorkflowChrome workflow="receiving"><ReceivingScreen/></FieldWorkflowChrome></AuthGate>;}
