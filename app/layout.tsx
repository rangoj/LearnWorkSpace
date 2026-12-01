import type {Metadata} from 'next';
import './globals.css';
export const metadata:Metadata={title:'知行学习室 · 个人学习教练',description:'把课程学透，让知识真正用起来。你的课程、知识拓展与实践空间。',icons:{icon:'/favicon.svg'}};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="zh-CN"><body>{children}</body></html>;}
