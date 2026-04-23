import { Router } from 'express'
import { pool } from '../db'

const router = Router()

router.get('/', async (_req, res) => {
  try {
    const result = await pool.query('SELECT key, value FROM settings')
    const settings = result.rows.reduce((acc, row) => {
      acc[row.key] = row.value
      return acc
    }, {} as Record<string, string>)
    res.json(settings)
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Internal server error' })
  }
})

router.put('/:key', async (req, res) => {
  try {
    const { key } = req.params
    const { value } = req.body
    await pool.query(
      'INSERT INTO settings (key, value) VALUES ($1, $2) ON CONFLICT (key) DO UPDATE SET value = $2',
      [key, value]
    )
    res.status(204).send()
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Internal server error' })
  }
})

router.put('/', async (req, res) => {
  try {
    const { key, value } = req.body
    await pool.query(
      `INSERT INTO settings (key, value) VALUES ($1, $2)
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
      [key, value]
    )
    res.json({ success: true })
  } catch (error) {
    res.status(500).json({ error: 'Failed to update setting' })
  }
})

router.post('/reset', async (_req, res) => {
  try {
    // Truncate tables and cascade to clear all data
    await pool.query('TRUNCATE TABLE plaid_items CASCADE')
    await pool.query('TRUNCATE TABLE plaid_accounts CASCADE')
    await pool.query('TRUNCATE TABLE plaid_transactions CASCADE')
    await pool.query('TRUNCATE TABLE transactions CASCADE')
    await pool.query('TRUNCATE TABLE installment_plans CASCADE')
    // Optionally reset settings to defaults or keep them. Let's keep them.
    res.json({ success: true })
  } catch (error) {
    console.error('Failed to reset app:', error)
    res.status(500).json({ error: 'Failed to reset application' })
  }
})

export default router
