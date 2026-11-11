import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { BrowserRouter } from 'react-router'
import { stConfig } from './supertokens.tsx'
import SuperTokens, { SuperTokensWrapper } from 'supertokens-auth-react'

SuperTokens.init(stConfig)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <SuperTokensWrapper>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </SuperTokensWrapper>
  </StrictMode>,
)
