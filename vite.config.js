import {defineConfig,loadEnv} from 'vite'
import {learningEndpoint} from './server/learning.js'

export default defineConfig(({mode,command})=>{
  const env=loadEnv(mode,process.cwd(),'OPENAI_')
  const enabled=command==='serve'&&!!env.OPENAI_API_KEY
  return {
    define:{__LEARNING_ONLINE__:JSON.stringify(enabled)},
    plugins:[{
      name:'local-learning',
      configureServer(server){
        server.middlewares.use(learningEndpoint({key:env.OPENAI_API_KEY,model:env.OPENAI_MODEL||undefined}))
      }
    }]
  }
})
