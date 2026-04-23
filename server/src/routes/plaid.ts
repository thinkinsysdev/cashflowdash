import { Router } from 'express'
import { Configuration, PlaidApi, PlaidEnvironments, Products, CountryCode } from 'plaid'
import { pool } from '../db'
import dotenv from 'dotenv'

dotenv.config()

const router = Router()

const configuration = new Configuration({
  basePath: PlaidEnvironments[process.env.PLAID_ENV || 'sandbox'],
  baseOptions: {
    headers: {
      'PLAID-CLIENT-ID': process.env.PLAID_CLIENT_ID,
      'PLAID-SECRET': process.env.PLAID_SECRET,
    },
  },
})

const client = new PlaidApi(configuration)

router.post('/create_link_token', async (_req, res) => {
  try {
    const request = {
      user: {
        // In a real app with users, this would be the current user's ID
        client_user_id: 'global_user_1',
      },
      client_name: 'Cashflow App',
      products: [Products.Transactions],
      language: 'en',
      country_codes: [CountryCode.Us],
    }
    const createTokenResponse = await client.linkTokenCreate(request)
    res.json(createTokenResponse.data)
  } catch (error: any) {
    console.error('Error creating link token:', error.response?.data || error.message)
    res.status(500).json({ error: 'Failed to create link token' })
  }
})

router.post('/set_access_token', async (req, res) => {
  try {
    const { public_token } = req.body
    
    // Exchange public token for access token
    const exchangeResponse = await client.itemPublicTokenExchange({
      public_token: public_token,
    })
    
    const accessToken = exchangeResponse.data.access_token
    const itemId = exchangeResponse.data.item_id
    
    // Save to database
    await pool.query(
      `INSERT INTO plaid_items (item_id, access_token) VALUES ($1, $2) ON CONFLICT (item_id) DO UPDATE SET access_token = EXCLUDED.access_token, updated_at = NOW()`,
      [itemId, accessToken]
    )
    
    res.json({ success: true, item_id: itemId })
  } catch (error: any) {
    console.error('Error exchanging public token:', error.response?.data || error.message)
    res.status(500).json({ error: 'Failed to exchange public token' })
  }
})

export default router
