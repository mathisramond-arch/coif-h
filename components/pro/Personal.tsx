type A = { first_name: string; last_name: string; email: string; phone: string; since_year: number };
export function Personal({ a }: { a: A }) {
  return (
    <fieldset style={{ marginTop: 20 }}><legend>Informations personnelles</legend>
      <div className="two">
        <div><label>Prénom</label><input readOnly value={a.first_name} /></div><div><label>Nom</label><input readOnly value={a.last_name} /></div>
        <div><label>Email</label><input readOnly value={a.email} /></div><div><label>Téléphone</label><input readOnly value={a.phone} /></div>
        <div><label>Exerce depuis</label><input readOnly value={a.since_year} /></div>
      </div>
      <p className="note">Ces informations ont été vérifiées et ne se modifient pas ici. Pour les changer, contactez coif’h.</p>
    </fieldset>
  );
}
