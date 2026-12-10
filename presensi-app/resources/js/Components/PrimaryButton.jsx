import { Button } from '@/Components/metronic/button';

export default function PrimaryButton({ type = 'submit', ...props }) {
    return <Button type={type} {...props} />;
}
