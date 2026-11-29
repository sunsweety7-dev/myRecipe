import type {Metadata} from "next";
import "./style.css";
export const metadata: Metadata={title:"마이레시피(myRecipe)",description:"우리 가족의 저녁을 위한 식단과 레시피"};
export default function Layout({children}:{children:React.ReactNode}){return <html lang="ko"><body>{children}</body></html>}
