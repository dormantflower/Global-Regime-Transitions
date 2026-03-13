import pandas as pd
import numpy as np

def clean_democracy_data(input_file='demVis\\data\\democracy_data.csv', output_file='demVis\\data\\clean1.csv'):
    print("Starting data load...")
    df = pd.read_csv(input_file, na_values=['NA', 'N/A', ''])

    columns_to_keep = [
        'country_name', 'country_code', 'year',
        'regime_category_index', 'regime_category', 'is_democracy', 'is_presidential',
        'president_name', 'president_accesion_year',
        'monarch_name', 'monarch_accession_year',
        'is_colony', 'colony_of', 'colony_administrated_by',
        'has_new_constitution', 'has_full_suffrage', 'has_alternation',
        'has_postponed_election', 'has_free_and_fair_election', 'is_multiparty',
        'electoral_category_index',
        'parliament_chambers', 'lower_house_members', 'upper_house_members',
        'election_system', 'has_proportional_voting',
        'is_female_monarch', 'is_female_president'
    ]

    df = df[columns_to_keep].copy()
    df = df.fillna('')

    def standardize_colonial_power(row):
        if str(row['is_colony']).upper() != 'TRUE':
            return ''

        admin_info = f"{row.get('colony_of', '')} {row.get('colony_administrated_by', '')}".lower()

        if any(keyword in admin_info for keyword in ['kingdom', 'uk', 'british', 'england']):
            return 'British'
        elif any(keyword in admin_info for keyword in ['france', 'french']):
            return 'French'
        else:
            return 'Other'

    df['clean_colony_power'] = df.apply(standardize_colonial_power, axis=1)
    for col in df.columns:
        if df[col].dtype == bool or df[col].apply(type).eq(bool).any():
            df[col] = df[col].map({True: 'TRUE', False: 'FALSE', '': ''})

    print("Saving cleaned data...")
    df.to_csv(output_file, index=False)

    print(f"Cleaned data saved. Kept {len(df.columns)} columns.")
    print("Added 'clean_colony_power' with values: British / French / Other.")
    print("Replaced all NA/blank values with empty strings.")
    print(f"Output file: {output_file}")


if __name__ == "__main__":
    clean_democracy_data()