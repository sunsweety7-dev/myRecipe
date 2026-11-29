import type {Metadata} from "next";
import "./style.css";
export const metadata: Metadata={title:"오늘, 뭐 먹지? | Family Meal Planner",description:"우리 가족의 저녁을 위한 식단과 레시피"};
export default function Layout({children}:{children:React.ReactNode}){return <html lang="ko"><body>{children}</body></html>}
