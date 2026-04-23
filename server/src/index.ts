import express from 'express'
import cors from 'cors'
import dotenv from 'dotenv'

dotenv.config({ path: process.env.NODE_ENV === 'production' ? '.env.production' : '.env.development' })

import transactionsRouter from './routes/transactions'
import installmentsRouter from './routes/installments'
import settingsRouter from './routes/settings'
import projectionRouter from './routes/projection'

const app = express()

app.use(cors())
app.use(express.json())

import plaidRouter from './routes/plaid'
import onboardingRouter from './routes/onboarding'

app.use('/api/transactions', transactionsRouter)
app.use('/api/installments', installmentsRouter)
app.use('/api/settings', settingsRouter)
app.use('/api/projection', projectionRouter)
app.use('/api/plaid', plaidRouter)
app.use('/api/onboarding', onboardingRouter)

const port = process.env.PORT || 3001

app.listen(port, () => {
  console.log(`Server listening on port ${port}`)
})
