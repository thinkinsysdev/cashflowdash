import { Router } from 'express'
import { pool } from '../db'
import { analyzeTransactions } from '../lib/ai'

const router = Router()

router.post('/analyze', async (_req, res) => {
  try {
    // Fetch last 90 days of transactions from our DB
    const { rows } = await pool.query(
      `SELECT name, amount, date, category 
       FROM plaid_transactions 
       WHERE date >= NOW() - INTERVAL '90 days'
       ORDER BY date DESC`
    )

    if (rows.length === 0) {
      return res.json({ suggestions: [] })
    }

    // Call our AI lib
    const suggestions = await analyzeTransactions(rows)
    res.json({ suggestions })
  } catch (error: any) {
    console.error('Error analyzing transactions:', error)
    res.status(500).json({ error: 'Failed to analyze transactions' })
  }
})

router.post('/approve', async (req, res) => {
  try {
    const { transactions } = req.body

    for (const txn of transactions) {
      await pool.query(
        `INSERT INTO transactions 
          (label, type, amount, frequency, start_date)
         VALUES ($1, $2, $3, $4, $5)`,
        [txn.label, txn.type, txn.amount, txn.frequency, txn.start_date]
      )
    }

    res.json({ success: true })
  } catch (error: any) {
    console.error('Error approving transactions:', error)
    res.status(500).json({ error: 'Failed to approve transactions' })
  }
})

router.get('/status', async (_req, res) => {
  try {
    // If no plaid_items, we need to link bank
    const itemsRes = await pool.query('SELECT COUNT(*) FROM plaid_items')
    const hasLinkedBank = parseInt(itemsRes.rows[0].count) > 0

    // If no recurring transactions, we need to do AI analysis
    const txnsRes = await pool.query('SELECT COUNT(*) FROM transactions')
    const hasRecurringTxns = parseInt(txnsRes.rows[0].count) > 0

    res.json({
      needsOnboarding: !hasLinkedBank || !hasRecurringTxns,
      step: !hasLinkedBank ? 'link_bank' : (!hasRecurringTxns ? 'analyze' : 'done')
    })
  } catch (error: any) {
    res.status(500).json({ error: 'Failed to get status' })
  }
})

export default router
