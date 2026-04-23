import { Router } from 'express'
import { Configuration, PlaidApi, PlaidEnvironments, Products, CountryCode } from 'plaid'
import { pool } from '../db'
import dotenv from 'dotenv'

dotenv.config({ path: process.env.NODE_ENV === 'production' ? '.env.production' : '.env.development' })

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

async function syncAccounts() {
  const itemsResult = await pool.query('SELECT item_id, access_token FROM plaid_items')
  for (const row of itemsResult.rows) {
    try {
      const accountsResponse = await client.accountsGet({
        access_token: row.access_token,
      })
      const accounts = accountsResponse.data.accounts
      
      for (const acc of accounts) {
        await pool.query(
          `INSERT INTO plaid_accounts 
            (item_id, account_id, name, mask, official_name, type, subtype, current_balance, available_balance, iso_currency_code, updated_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NOW())
           ON CONFLICT (account_id) DO UPDATE SET 
            name = EXCLUDED.name,
            mask = EXCLUDED.mask,
            official_name = EXCLUDED.official_name,
            type = EXCLUDED.type,
            subtype = EXCLUDED.subtype,
            current_balance = EXCLUDED.current_balance,
            available_balance = EXCLUDED.available_balance,
            updated_at = NOW()`,
          [
            row.item_id,
            acc.account_id,
            acc.name,
            acc.mask,
            acc.official_name,
            acc.type,
            acc.subtype,
            acc.balances.current,
            acc.balances.available,
            acc.balances.iso_currency_code
          ]
        )
      }

      // Sync transactions for the last 90 days
      const startDate = new Date()
      startDate.setDate(startDate.getDate() - 90)
      
      const transactionsResponse = await client.transactionsGet({
        access_token: row.access_token,
        start_date: startDate.toISOString().split('T')[0],
        end_date: new Date().toISOString().split('T')[0],
        options: { count: 500 }
      })

      for (const txn of transactionsResponse.data.transactions) {
        await pool.query(
          `INSERT INTO plaid_transactions 
            (item_id, account_id, transaction_id, name, amount, date, category)
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           ON CONFLICT (transaction_id) DO UPDATE SET 
            name = EXCLUDED.name,
            amount = EXCLUDED.amount,
            date = EXCLUDED.date,
            category = EXCLUDED.category`,
          [
            row.item_id,
            txn.account_id,
            txn.transaction_id,
            txn.name,
            txn.amount, // Plaid amount: positive is money leaving (expense), negative is money entering (income)
            txn.date,
            txn.category ? txn.category[0] : null
          ]
        )
      }

    } catch (err: any) {
      console.error(`Failed to sync accounts for item ${row.item_id}:`, err.response?.data || err.message)
    }
  }
}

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
    
    // Immediately sync accounts
    await syncAccounts()
    
    res.json({ success: true, item_id: itemId })
  } catch (error: any) {
    console.error('Error exchanging public token:', error.response?.data || error.message)
    res.status(500).json({ error: 'Failed to exchange public token' })
  }
})

router.post('/sync_accounts', async (_req, res) => {
  try {
    await syncAccounts()
    res.json({ success: true })
  } catch (error: any) {
    console.error('Error syncing accounts:', error.response?.data || error.message)
    res.status(500).json({ error: 'Failed to sync accounts' })
  }
})

router.get('/accounts', async (_req, res) => {
  try {
    const result = await pool.query('SELECT * FROM plaid_accounts ORDER BY name ASC')
    res.json(result.rows)
  } catch (error: any) {
    console.error('Error fetching accounts:', error)
    res.status(500).json({ error: 'Failed to fetch accounts' })
  }
})

export default router
