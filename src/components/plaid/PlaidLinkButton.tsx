import React, { useEffect, useState, useCallback } from 'react'
import { usePlaidLink } from 'react-plaid-link'
import { api } from '../../api/client'

interface PlaidLinkButtonProps {
  onSuccessCallback?: () => void;
  buttonText?: string;
  className?: string;
}

export default function PlaidLinkButton({ onSuccessCallback, buttonText = 'Link Bank Account', className = 'btn btn--primary' }: PlaidLinkButtonProps) {
  const [linkToken, setLinkToken] = useState<string | null>(null)
  const [linking, setLinking] = useState(false)
  const [successMsg, setSuccessMsg] = useState('')

  useEffect(() => {
    // Generate a link token on mount
    const fetchLinkToken = async () => {
      try {
        const res = await api.plaid.createLinkToken()
        setLinkToken(res.link_token)
      } catch (err) {
        console.error('Failed to fetch link token:', err)
      }
    }
    fetchLinkToken()
  }, [])

  const onSuccess = useCallback(async (publicToken: string) => {
    setLinking(true)
    try {
      await api.plaid.setAccessToken(publicToken)
      setSuccessMsg('Account successfully linked!')
      if (onSuccessCallback) {
        onSuccessCallback()
      }
    } catch (err) {
      console.error('Failed to set access token:', err)
      setSuccessMsg('Error linking account.')
    } finally {
      setLinking(false)
    }
  }, [])

  const config = {
    token: linkToken!,
    onSuccess,
  }

  const { open, ready } = usePlaidLink(config)

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', alignItems: 'flex-start' }}>
      <button 
        className={className}
        onClick={() => open()} 
        disabled={!ready || linking}
      >
        {linking ? 'Linking...' : buttonText}
      </button>
      {successMsg && <div style={{ fontSize: '14px', color: successMsg.includes('Error') ? 'var(--danger)' : 'var(--success)' }}>{successMsg}</div>}
    </div>
  )
}
