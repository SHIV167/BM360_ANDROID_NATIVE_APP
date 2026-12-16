import { describe, it, expect } from '@jest/globals'
import { photoUrl, ApiError } from '../api'

describe('photoUrl', () => {
  it('returns null for falsy input', () => {
    expect(photoUrl(null)).toBeNull()
    expect(photoUrl(undefined)).toBeNull()
    expect(photoUrl('')).toBeNull()
  })

  it('passes absolute URLs through unchanged', () => {
    expect(photoUrl('https://res.cloudinary.com/x/y.jpg')).toBe('https://res.cloudinary.com/x/y.jpg')
    expect(photoUrl('http://example.com/a.png')).toBe('http://example.com/a.png')
  })

  it('prefixes /api/photo refs with API_BASE', () => {
    const url = photoUrl('/api/photo?file=abc.jpg')
    expect(url).toMatch(/^https?:\/\//)
    expect(url).toContain('/api/photo?file=abc.jpg')
  })

  it('wraps bare filenames as /api/photo?file=', () => {
    const url = photoUrl('photo_123.jpg')!
    expect(url).toContain('/api/photo?file=')
    expect(url).toContain('photo_123.jpg')
  })

  it('encodes special characters in filenames', () => {
    const url = photoUrl('my photo (1).jpg')!
    expect(url).not.toContain(' ')
    expect(url).toContain(encodeURIComponent('my photo (1).jpg'))
  })

  it('handles legacy /photos/ paths', () => {
    const url = photoUrl('/photos/old.jpg')!
    expect(url).toContain('/api/photo?file=')
    expect(url).toContain(encodeURIComponent('/photos/old.jpg'))
  })
})

describe('ApiError', () => {
  it('carries status and message', () => {
    const e = new ApiError('boom', 401)
    expect(e.message).toBe('boom')
    expect(e.status).toBe(401)
    expect(e).toBeInstanceOf(Error)
  })
})
