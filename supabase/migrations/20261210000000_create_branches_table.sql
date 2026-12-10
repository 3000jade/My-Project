-- Create official office branches catalog and optional branch_id reference on profiles
CREATE TABLE IF NOT EXISTS public.branches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  address text NOT NULL,
  phone text DEFAULT '',
  email text DEFAULT '',
  office_hours text DEFAULT 'Mon–Fri, 8:30 AM – 5:30 PM',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_branches_lower_name ON public.branches (lower(name));

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS branch_id uuid REFERENCES public.branches(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_profiles_branch_id ON public.profiles (branch_id);

-- Seed default Human Shelter Realty branches if table is empty
INSERT INTO public.branches (name, address, phone, email, office_hours, is_active)
SELECT v.name, v.address, v.phone, v.email, v.office_hours, true
FROM (
  VALUES
    ('Marikina (Main)', '26 Domitilla St., Provident Village, Tañong, Marikina City', '+63 917 320 6778', 'marikina@humanshelter.info', 'Mon–Fri, 8:30 AM – 5:30 PM'),
    ('Pampanga', 'MacArthur Highway, San Fernando, Pampanga', '+63 917 320 6778', 'pampanga@humanshelter.info', 'Mon–Fri, 8:30 AM – 5:30 PM'),
    ('Tarlac', 'McArthur Highway, Tarlac City, Tarlac', '+63 917 320 6778', 'tarlac@humanshelter.info', 'Mon–Fri, 8:30 AM – 5:30 PM'),
    ('Batangas', 'National Highway, Lipa City, Batangas', '+63 917 320 6778', 'batangas@humanshelter.info', 'Mon–Fri, 8:30 AM – 5:30 PM'),
    ('Bulacan', 'MacArthur Highway, Malolos, Bulacan', '+63 917 320 6778', 'bulacan@humanshelter.info', 'Mon–Fri, 8:30 AM – 5:30 PM'),
    ('Cavite', 'Aguinaldo Highway, Imus, Cavite', '+63 917 320 6778', 'cavite@humanshelter.info', 'Mon–Fri, 8:30 AM – 5:30 PM')
) AS v(name, address, phone, email, office_hours)
WHERE NOT EXISTS (SELECT 1 FROM public.branches WHERE lower(public.branches.name) = lower(v.name));
