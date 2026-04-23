import { Router } from 'express'
import { pool } from '../db'

const router = Router()

router.get('/', async (_req, res) => {
  try {
    const result = await pool.query('SELECT * FROM installment_plans ORDER BY start_date DESC')
    res.json(result.rows)
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Internal server error' })
  }
})

router.post('/', async (req, res) => {
  try {
    const { label, total_amount, num_installments, interval, start_date, note } = req.body
    const result = await pool.query(
      `INSERT INTO installment_plans (label, total_amount, num_installments, interval, start_date, note)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [label, total_amount, num_installments, interval, start_date, note]
    )
    res.status(201).json(result.rows[0])
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Internal server error' })
  }
})

router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params
    const { label, total_amount, num_installments, interval, start_date, note } = req.body
    const result = await pool.query(
      `UPDATE installment_plans 
       SET label = $1, total_amount = $2, num_installments = $3, interval = $4, start_date = $5, note = $6, updated_at = NOW()
       WHERE id = $7 RETURNING *`,
      [label, total_amount, num_installments, interval, start_date, note, id]
    )
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Not found' })
    }
    res.json(result.rows[0])
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Internal server error' })
  }
})

router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params
    const result = await pool.query('DELETE FROM installment_plans WHERE id = $1 RETURNING *', [id])
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Not found' })
    }
    res.status(204).send()
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Internal server error' })
  }
})

export default router
