import { Button } from '@/Components/metronic/button';

export default function SecondaryButton({ type = 'button', ...props }) {
    return <Button type={type} variant="outline" {...props} />;
}
