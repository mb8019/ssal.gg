import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClientProvider } from '@tanstack/react-query'
// 글꼴은 글자 묶음 92개로 나뉜 것을 쓴다(main.tsx에서 불러야 Vite가 글꼴 파일 경로를 맞춰 준다).
// 예전에는 한글 11,172자가 다 든 2MB짜리 한 파일이라, 처음 온 사람은 화면 코드 전체의 열네 배를 글꼴로 받았다.
// 나뉜 것은 화면에 나온 글자가 든 묶음만 받는다. 글자 모양은 같다(같은 1.3.9판).
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css'
import './index.css'
import App from './App.tsx'
import { AuthProvider } from './contexts/AuthProvider.tsx'
import { LanguageProvider } from './contexts/LanguageProvider.tsx'
import { ThemeProvider } from './contexts/ThemeProvider.tsx'
import { queryClient } from './lib/queryClient.ts'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <LanguageProvider>
          <AuthProvider>
            <App />
          </AuthProvider>
        </LanguageProvider>
      </ThemeProvider>
    </QueryClientProvider>
  </StrictMode>,
)
