import { useState } from 'react'
import heroImg from './assets/hero.png'
import reactLogo from './assets/react.svg'
import viteLogo from './assets/vite.svg'

function App() {
  const [count, setCount] = useState(0)

  return (
    <div className="min-h-screen bg-gray-50 text-gray-800 font-sans px-4 py-12 flex flex-col items-center">
      <section id="center" className="flex flex-col items-center text-center w-full max-w-3xl">
        <div className="flex flex-wrap items-center justify-center gap-8 mb-12">
          <img src={heroImg} className="w-44 h-auto drop-shadow-lg" alt="" />
          <img src={reactLogo} className="w-24 h-24 hover:rotate-180 transition-transform duration-700" alt="React logo" />
          <img src={viteLogo} className="w-24 h-24 hover:scale-110 transition-transform duration-300" alt="Vite logo" />
        </div>

        <div className="mb-8">
          <h1 className="text-4xl md:text-5xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-blue-600 to-cyan-500 mb-4">
            Hello from Docker Compose Watch
          </h1>
          <h1 className="text-3xl font-bold text-gray-900 mb-6">Get started</h1>
          <p className="text-lg text-gray-600">
            Edit <code className="bg-gray-200 text-gray-800 px-1.5 py-0.5 rounded font-mono text-sm">src/App.tsx</code> and save to test <code className="bg-gray-200 text-gray-800 px-1.5 py-0.5 rounded font-mono text-sm">HMR</code>
          </p>
        </div>

        <button
          type="button"
          className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg shadow-md transition-colors duration-200"
          onClick={() => setCount((count) => count + 1)}
        >
          Count is {count}
        </button>
      </section>

      <div className="w-full max-w-4xl h-px bg-gray-300 my-16"></div>

      <section id="next-steps" className="grid grid-cols-1 md:grid-cols-2 gap-8 w-full max-w-4xl">
        <div id="docs" className="bg-white p-8 rounded-2xl shadow-sm border border-gray-100 flex flex-col items-start">
          <svg className="w-8 h-8 text-blue-500 mb-5" role="presentation" aria-hidden="true">
            <use href="/icons.svg#documentation-icon"></use>
          </svg>
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Documentation</h2>
          <p className="text-gray-500 mb-6">Your questions, answered</p>
          <ul className="flex flex-col gap-4 w-full p-0 m-0 list-none">
            <li>
              <a href="https://vite.dev/" target="_blank" rel="noreferrer" className="flex items-center gap-3 text-gray-700 hover:text-blue-600 hover:bg-gray-50 p-3 rounded-xl transition-all">
                <img className="w-6 h-6" src={viteLogo} alt="" />
                <span className="font-medium">Explore Vite</span>
              </a>
            </li>
            <li>
              <a href="https://react.dev/" target="_blank" rel="noreferrer" className="flex items-center gap-3 text-gray-700 hover:text-blue-600 hover:bg-gray-50 p-3 rounded-xl transition-all">
                <img className="w-6 h-6" src={reactLogo} alt="" />
                <span className="font-medium">Learn more</span>
              </a>
            </li>
          </ul>
        </div>

        <div id="social" className="bg-white p-8 rounded-2xl shadow-sm border border-gray-100 flex flex-col items-start">
          <svg className="w-8 h-8 text-indigo-500 mb-5" role="presentation" aria-hidden="true">
            <use href="/icons.svg#social-icon"></use>
          </svg>
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Connect with us</h2>
          <p className="text-gray-500 mb-6">Join the Vite community</p>
          <ul className="flex flex-col gap-4 w-full p-0 m-0 list-none">
            <li>
              <a href="https://github.com/vitejs/vite" target="_blank" rel="noreferrer" className="flex items-center gap-3 text-gray-700 hover:text-indigo-600 hover:bg-gray-50 p-3 rounded-xl transition-all">
                <svg className="w-6 h-6 fill-current" role="presentation" aria-hidden="true">
                  <use href="/icons.svg#github-icon"></use>
                </svg>
                <span className="font-medium">GitHub</span>
              </a>
            </li>
            <li>
              <a href="https://chat.vite.dev/" target="_blank" rel="noreferrer" className="flex items-center gap-3 text-gray-700 hover:text-indigo-600 hover:bg-gray-50 p-3 rounded-xl transition-all">
                <svg className="w-6 h-6 fill-current" role="presentation" aria-hidden="true">
                  <use href="/icons.svg#discord-icon"></use>
                </svg>
                <span className="font-medium">Discord</span>
              </a>
            </li>
            <li>
              <a href="https://x.com/vite_js" target="_blank" rel="noreferrer" className="flex items-center gap-3 text-gray-700 hover:text-indigo-600 hover:bg-gray-50 p-3 rounded-xl transition-all">
                <svg className="w-6 h-6 fill-current" role="presentation" aria-hidden="true">
                  <use href="/icons.svg#x-icon"></use>
                </svg>
                <span className="font-medium">X.com</span>
              </a>
            </li>
            <li>
              <a href="https://bsky.app/profile/vite.dev" target="_blank" rel="noreferrer" className="flex items-center gap-3 text-gray-700 hover:text-indigo-600 hover:bg-gray-50 p-3 rounded-xl transition-all">
                <svg className="w-6 h-6 fill-current" role="presentation" aria-hidden="true">
                  <use href="/icons.svg#bluesky-icon"></use>
                </svg>
                <span className="font-medium">Bluesky</span>
              </a>
            </li>
          </ul>
        </div>
      </section>

      <div className="w-full max-w-4xl h-px bg-gray-300 my-16"></div>
      <section id="spacer" className="h-16"></section>
    </div>
  )
}

export default App
