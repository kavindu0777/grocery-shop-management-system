// One look for every status the server sends (api.md section 0).
const TONE = {
  'Paid': 'green', 'Partially Paid': 'yellow', 'Not Paid': 'red',
  'In Stock': 'green', 'Low Stock': 'yellow', 'Out of Stock': 'red',
  active: 'green', cancelled: 'grey',
};
export default function StatusBadge({ status }) {
  return <span className={`badge badge-${TONE[status] ?? 'grey'}`}>{status}</span>;
}
