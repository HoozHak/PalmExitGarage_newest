export default function SalesTaxNote({rate, error, retry}) {
  if (error) return <div role="alert">Couldn’t load sales tax. <button type="button" onClick={retry}>Try again</button></div>
  if (rate == null) return <div role="status">Loading sales tax…</div>
  return <div style={{lineHeight:1.5}}>
    <strong>Sales tax on parts · {(rate * 100).toFixed(2)}%</strong>
    <div style={{fontSize:14,color:'#ddd'}}>Ordinary repair labor is not taxed.</div>
  </div>
}
