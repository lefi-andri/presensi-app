import { Button } from '@/Components/metronic/button';

export default function DangerButton({ type = 'submit', ...props }) {
    return <Button type={type} variant="destructive" {...props} />;
}
