// Indian Pincode -> State, District, City auto-detection helper
// Uses India Post Pincode API with fast built-in offline fallbacks

const EXACT_PINCODE_FALLBACK = {
  '638452': { state: 'Tamil Nadu', district: 'Erode', city: 'Gobichettipalayam' },
  '638001': { state: 'Tamil Nadu', district: 'Erode', city: 'Erode' },
  '600001': { state: 'Tamil Nadu', district: 'Chennai', city: 'Chennai' },
  '641001': { state: 'Tamil Nadu', district: 'Coimbatore', city: 'Coimbatore' },
  '625001': { state: 'Tamil Nadu', district: 'Madurai', city: 'Madurai' },
  '560001': { state: 'Karnataka', district: 'Bengaluru Urban', city: 'Bengaluru' },
  '400001': { state: 'Maharashtra', district: 'Mumbai', city: 'Mumbai' },
  '411001': { state: 'Maharashtra', district: 'Pune', city: 'Pune' },
  '110001': { state: 'Delhi', district: 'New Delhi', city: 'New Delhi' },
  '500001': { state: 'Telangana', district: 'Hyderabad', city: 'Hyderabad' },
  '700001': { state: 'West Bengal', district: 'Kolkata', city: 'Kolkata' },
  '682001': { state: 'Kerala', district: 'Ernakulam', city: 'Kochi' },
  '380001': { state: 'Gujarat', district: 'Ahmedabad', city: 'Ahmedabad' },
  '302001': { state: 'Rajasthan', district: 'Jaipur', city: 'Jaipur' },
  '226001': { state: 'Uttar Pradesh', district: 'Lucknow', city: 'Lucknow' },
}

const PREFIX_3_FALLBACK = {
  '600': { state: 'Tamil Nadu', district: 'Chennai', city: 'Chennai' },
  '638': { state: 'Tamil Nadu', district: 'Erode', city: 'Erode' },
  '641': { state: 'Tamil Nadu', district: 'Coimbatore', city: 'Coimbatore' },
  '625': { state: 'Tamil Nadu', district: 'Madurai', city: 'Madurai' },
  '560': { state: 'Karnataka', district: 'Bengaluru Urban', city: 'Bengaluru' },
  '400': { state: 'Maharashtra', district: 'Mumbai', city: 'Mumbai' },
  '411': { state: 'Maharashtra', district: 'Pune', city: 'Pune' },
  '110': { state: 'Delhi', district: 'New Delhi', city: 'New Delhi' },
  '500': { state: 'Telangana', district: 'Hyderabad', city: 'Hyderabad' },
  '700': { state: 'West Bengal', district: 'Kolkata', city: 'Kolkata' },
  '682': { state: 'Kerala', district: 'Ernakulam', city: 'Kochi' },
  '380': { state: 'Gujarat', district: 'Ahmedabad', city: 'Ahmedabad' },
  '302': { state: 'Rajasthan', district: 'Jaipur', city: 'Jaipur' },
  '226': { state: 'Uttar Pradesh', district: 'Lucknow', city: 'Lucknow' },
}

export async function lookupIndianPincode(rawPin) {
  const pin = String(rawPin || '').replace(/[^0-9]/g, '')
  if (pin.length !== 6) return null

  try {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 3500)
    const res = await fetch(`https://api.postalpincode.in/pincode/${pin}`, {
      signal: controller.signal,
    })
    clearTimeout(timer)
    if (res.ok) {
      const json = await res.json()
      const entry = Array.isArray(json) ? json[0] : null
      const po = entry?.Status === 'Success' && Array.isArray(entry?.PostOffice)
        ? entry.PostOffice[0]
        : null
      if (po) {
        const talukVal = po.Block && po.Block !== 'NA' ? po.Block : po.Division || po.Name || po.District || ''
        return {
          pincode: pin,
          state: po.State || '',
          district: po.District || '',
          city: talukVal,
          taluk: talukVal,
        }
      }
    }
  } catch {
    // fallback below
  }

  if (EXACT_PINCODE_FALLBACK[pin]) {
    const fb = EXACT_PINCODE_FALLBACK[pin]
    return { pincode: pin, ...fb, taluk: fb.city }
  }
  const p3 = pin.slice(0, 3)
  if (PREFIX_3_FALLBACK[p3]) {
    const fb = PREFIX_3_FALLBACK[p3]
    return { pincode: pin, ...fb, taluk: fb.city }
  }
  return null
}
